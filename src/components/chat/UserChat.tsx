import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { MessageCircle, Send, X, Loader2, Image, Search, Headphones } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useTypingIndicator } from '@/hooks/useTypingIndicator';
import { useNotificationSound } from '@/hooks/useNotificationSound';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { TypingWelcome } from './TypingWelcome';

interface ChatMessage {
  id: string;
  sender_id: string;
  receiver_id: string | null;
  message: string;
  image_url?: string | null;
  is_from_admin: boolean;
  is_read: boolean;
  created_at: string;
}

const CHAT_POPUP_KEY = 'vortek_chat_last_popup';
const CHAT_INTERACTION_KEY = 'vortek_chat_interacted';

export function UserChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoCloseTimer = useRef<NodeJS.Timeout | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();
  const { isOtherTyping, updateTypingStatus } = useTypingIndicator(user?.id, false);
  const { playNotificationSound } = useNotificationSound();
  const { requestPermission, sendNotification } = usePushNotifications();

  // Track user interaction
  const handleInteraction = useCallback(() => {
    if (!hasInteracted) {
      setHasInteracted(true);
      localStorage.setItem(CHAT_INTERACTION_KEY, 'true');
    }
    // Clear auto-close timer on any interaction
    if (autoCloseTimer.current) {
      clearTimeout(autoCloseTimer.current);
      autoCloseTimer.current = null;
    }
  }, [hasInteracted]);

  // Smart auto-open logic: only on first login of the day, not every refresh
  useEffect(() => {
    if (!user) return;

    const lastPopup = localStorage.getItem(CHAT_POPUP_KEY);
    const today = new Date().toDateString();
    const interacted = localStorage.getItem(CHAT_INTERACTION_KEY);

    // Only popup if it's the first visit today and user hasn't interacted before
    if (lastPopup !== today && !interacted) {
      const timer = setTimeout(() => {
        setIsOpen(true);
        localStorage.setItem(CHAT_POPUP_KEY, today);
        
        // Auto-close after 20 seconds if no interaction
        autoCloseTimer.current = setTimeout(() => {
          if (!hasInteracted) {
            setIsOpen(false);
          }
        }, 20000);
      }, 1500);
      
      return () => clearTimeout(timer);
    }
  }, [user, hasInteracted]);

  // Request push notification permission
  useEffect(() => {
    if (user && isOpen) {
      requestPermission();
    }
  }, [user, isOpen, requestPermission]);

  // Clear auto-close timer when chat closes or interaction happens
  useEffect(() => {
    if (!isOpen && autoCloseTimer.current) {
      clearTimeout(autoCloseTimer.current);
      autoCloseTimer.current = null;
    }
    
    return () => {
      if (autoCloseTimer.current) {
        clearTimeout(autoCloseTimer.current);
      }
    };
  }, [isOpen]);

  // Filter messages based on search query
  const filteredMessages = useMemo(() => {
    if (!searchQuery.trim()) return messages;
    const query = searchQuery.toLowerCase();
    return messages.filter(msg => msg.message.toLowerCase().includes(query));
  }, [messages, searchQuery]);

  // Fetch messages
  const fetchMessages = async () => {
    if (!user) return;
    setIsLoading(true);
    
    try {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('id, sender_id, receiver_id, message, image_url, is_from_admin, is_read, created_at')
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      const sortedData = (data || []).reverse();
      setMessages(sortedData);

      const unread = sortedData.filter(m => m.is_from_admin && !m.is_read).length;
      setUnreadCount(unread);
    } catch (error: any) {
      console.error('Error fetching messages:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Mark messages as read
  const markAsRead = async () => {
    if (!user) return;
    
    await supabase
      .from('chat_messages')
      .update({ is_read: true })
      .eq('receiver_id', user.id)
      .eq('is_read', false);
    
    setUnreadCount(0);
  };

  // Upload image
  const handleImageUpload = async (file: File) => {
    if (!user) return;
    handleInteraction();
    
    setIsUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('chat-attachments')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('chat-attachments')
        .getPublicUrl(fileName);

      const { error } = await supabase
        .from('chat_messages')
        .insert({
          sender_id: user.id,
          receiver_id: null,
          message: newMessage.trim() || 'Sent an image',
          image_url: publicUrl,
          is_from_admin: false,
        });

      if (error) throw error;
      setNewMessage('');
      
      // Send email notification to admin
      sendChatNotification('Sent an image');
      
      toast({ title: 'Image sent', description: 'Your screenshot has been sent' });
    } catch (error: any) {
      toast({
        title: 'Upload failed',
        description: error.message || 'Failed to upload image',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
    }
  };

  // Send email notification to admin
  const sendChatNotification = async (messageContent: string) => {
    try {
      // Try to get user's location
      let locationData: { country?: string; city?: string } = {};
      try {
        const geoResponse = await fetch('https://ipapi.co/json/');
        if (geoResponse.ok) {
          const geoData = await geoResponse.json();
          locationData = {
            country: geoData.country_name,
            city: geoData.city,
          };
        }
      } catch (e) {
        console.log('Could not get location');
      }

      await supabase.functions.invoke('send-admin-notification', {
        body: {
          type: 'chat_message',
          data: {
            userEmail: user?.email,
            userName: user?.user_metadata?.full_name || user?.email,
            message: messageContent,
            timestamp: new Date().toISOString(),
            ...locationData,
          },
        },
      });
    } catch (error) {
      console.error('Failed to send chat notification:', error);
    }
  };

  // Send message
  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newMessage.trim()) return;
    handleInteraction();
    
    const messageContent = newMessage.trim();
    setIsSending(true);
    
    try {
      const { error } = await supabase
        .from('chat_messages')
        .insert({
          sender_id: user.id,
          receiver_id: null,
          message: messageContent,
          is_from_admin: false,
        });

      if (error) throw error;
      setNewMessage('');
      
      // Send email notification to admin
      sendChatNotification(messageContent);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: 'Failed to send message',
        variant: 'destructive',
      });
    } finally {
      setIsSending(false);
    }
  };

  // Subscribe to real-time messages
  useEffect(() => {
    if (!user) return;

    fetchMessages();

    const channel = supabase
      .channel('user-chat')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chat_messages',
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newMsg = payload.new as ChatMessage;
            if (newMsg.sender_id === user.id || newMsg.receiver_id === user.id) {
              setMessages(prev => [...prev, newMsg]);
              if (newMsg.is_from_admin) {
                setIsOpen(true);
                playNotificationSound();
                
                // Send push notification for mobile
                sendNotification('New message from Support', {
                  body: newMsg.message,
                  tag: 'chat-message',
                });
                
                if (!newMsg.is_read) {
                  setUnreadCount(prev => prev + 1);
                }
              }
            }
          } else if (payload.eventType === 'UPDATE') {
            const updatedMsg = payload.new as ChatMessage;
            setMessages(prev => prev.map(msg => msg.id === updatedMsg.id ? updatedMsg : msg));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, playNotificationSound, sendNotification]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Mark as read when opened
  useEffect(() => {
    if (isOpen && unreadCount > 0) {
      markAsRead();
    }
  }, [isOpen]);

  if (!user) return null;

  // Highlight matching text in search
  const highlightText = (text: string) => {
    if (!searchQuery.trim()) return text;
    const regex = new RegExp(`(${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, i) => 
      regex.test(part) ? (
        <mark key={i} className="bg-yellow-300 text-black rounded px-0.5">{part}</mark>
      ) : part
    );
  };

  return (
    <>
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleImageUpload(file);
            e.target.value = '';
          }
        }}
      />

      {/* Chat Button */}
      <Button
        className="fixed bottom-4 right-4 h-14 w-14 rounded-full shadow-lg z-40 p-0 overflow-hidden"
        onClick={() => {
          setIsOpen(true);
          handleInteraction();
        }}
      >
        <div className="w-full h-full bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center">
          <div className="w-10 h-10 rounded-full bg-background/20 flex items-center justify-center">
            <Headphones className="h-5 w-5 text-primary-foreground" />
          </div>
        </div>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </Button>

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-4 right-4 z-50 w-80 sm:w-96" onClick={handleInteraction}>
          <Card className="glass-card shadow-2xl">
            <CardHeader className="flex flex-row items-center justify-between py-3 px-4">
              <CardTitle className="text-sm flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-primary" />
                Support Chat
              </CardTitle>
              <div className="flex items-center gap-1">
                <Button 
                  size="icon" 
                  variant="ghost" 
                  onClick={() => setShowSearch(!showSearch)}
                  className={showSearch ? 'bg-secondary' : ''}
                >
                  <Search className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" onClick={() => setIsOpen(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {/* Search Input */}
              {showSearch && (
                <div className="px-4 pb-2">
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search messages..."
                    className="h-8 text-sm"
                  />
                  {searchQuery && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Found {filteredMessages.length} message{filteredMessages.length !== 1 ? 's' : ''}
                    </p>
                  )}
                </div>
              )}
              <ScrollArea className="h-72 p-4" ref={scrollRef}>
                {isLoading ? (
                  <div className="flex items-center justify-center h-full">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredMessages.length === 0 ? (
                  searchQuery ? (
                    <div className="text-center text-muted-foreground text-sm py-8">
                      <MessageCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p>No messages match your search</p>
                    </div>
                  ) : (
                    <TypingWelcome />
                  )
                ) : (
                  <div className="space-y-3">
                    {filteredMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.is_from_admin ? 'justify-start' : 'justify-end'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-lg px-3 py-2 ${
                            msg.is_from_admin
                              ? 'bg-muted text-foreground'
                              : 'bg-primary text-primary-foreground'
                          }`}
                        >
                          {msg.image_url && (
                            <a href={msg.image_url} target="_blank" rel="noopener noreferrer">
                              <img 
                                src={msg.image_url} 
                                alt="Attachment" 
                                className="max-w-full rounded-md mb-2 cursor-pointer hover:opacity-90 transition-opacity"
                              />
                            </a>
                          )}
                          <p className="text-sm break-words">{highlightText(msg.message)}</p>
                          <div className="flex items-center gap-1 mt-1">
                            <p className="text-[10px] opacity-70">
                              {new Date(msg.created_at).toLocaleTimeString([], { 
                                hour: '2-digit', 
                                minute: '2-digit' 
                              })}
                            </p>
                            {!msg.is_from_admin && (
                              msg.is_read ? (
                                <span className="text-[10px] text-blue-400 flex items-center gap-0.5">
                                  <svg className="w-3 h-3" viewBox="0 0 16 16" fill="currentColor">
                                    <path d="M12.354 4.354a.5.5 0 0 0-.708-.708L5 10.293 1.854 7.146a.5.5 0 1 0-.708.708l3.5 3.5a.5.5 0 0 0 .708 0l7-7zm-4.208 7-.896-.897.707-.707.543.543 6.646-6.647a.5.5 0 0 1 .708.708l-7 7a.5.5 0 0 1-.708 0z"/>
                                    <path d="m5.354 7.146.896.897-.707.707-.897-.896a.5.5 0 1 1 .708-.708z"/>
                                  </svg>
                                </span>
                              ) : (
                                <span className="text-[10px] opacity-70 flex items-center gap-0.5">
                                  <svg className="w-3 h-3" viewBox="0 0 16 16" fill="currentColor">
                                    <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/>
                                  </svg>
                                </span>
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                
                {/* Typing indicator */}
                {isOtherTyping && (
                  <div className="flex justify-start mt-2">
                    <div className="bg-muted rounded-lg px-3 py-2 flex items-center gap-1">
                      <span className="flex gap-1">
                        <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </span>
                      <span className="text-xs text-muted-foreground ml-1">Admin is typing...</span>
                    </div>
                  </div>
                )}
              </ScrollArea>
              
              <form onSubmit={sendMessage} className="p-3 border-t border-border">
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                  >
                    {isUploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Image className="h-4 w-4" />
                    )}
                  </Button>
                  <Input
                    value={newMessage}
                    onChange={(e) => {
                      setNewMessage(e.target.value);
                      updateTypingStatus();
                      handleInteraction();
                    }}
                    placeholder="Type a message..."
                    className="flex-1"
                    disabled={isSending || isUploading}
                    onFocus={handleInteraction}
                  />
                  <Button type="submit" size="icon" disabled={isSending || !newMessage.trim() || isUploading}>
                    {isSending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}