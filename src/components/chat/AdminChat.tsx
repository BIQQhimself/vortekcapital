import { useState, useEffect, useRef, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { MessageCircle, Send, Loader2, User, ArrowLeft, Bell, Image, Search, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useTypingIndicator } from '@/hooks/useTypingIndicator';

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

interface UserConversation {
  user_id: string;
  email: string;
  full_name: string | null;
  last_message: string;
  last_message_time: string;
  unread_count: number;
}

export function AdminChat() {
  const [conversations, setConversations] = useState<UserConversation[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();
  const { toast } = useToast();
  const { requestPermission, sendNotification } = usePushNotifications();
  const { isOtherTyping, updateTypingStatus } = useTypingIndicator(user?.id, true, selectedUser?.user_id);

  // Filter conversations or messages based on search query
  const filteredConversations = useMemo(() => {
    if (!searchQuery.trim()) return conversations;
    const query = searchQuery.toLowerCase();
    return conversations.filter(c => 
      c.email.toLowerCase().includes(query) ||
      (c.full_name && c.full_name.toLowerCase().includes(query)) ||
      c.last_message.toLowerCase().includes(query)
    );
  }, [conversations, searchQuery]);

  const filteredMessages = useMemo(() => {
    if (!searchQuery.trim()) return messages;
    const query = searchQuery.toLowerCase();
    return messages.filter(msg => msg.message.toLowerCase().includes(query));
  }, [messages, searchQuery]);

  // Request notification permission
  const enableNotifications = async () => {
    const granted = await requestPermission();
    setNotificationsEnabled(granted);
    if (granted) {
      toast({ title: 'Notifications enabled', description: 'You will receive alerts for new messages' });
    } else {
      toast({ title: 'Notifications blocked', description: 'Please enable notifications in browser settings', variant: 'destructive' });
    }
  };

  // Check notification permission on mount
  useEffect(() => {
    if ('Notification' in window) {
      setNotificationsEnabled(Notification.permission === 'granted');
    }
  }, []);

  // Fetch all conversations (grouped by user) - optimized with parallel queries
  const fetchConversations = async () => {
    if (!user) return;
    setIsLoading(true);

    try {
      // Fetch messages and profiles in parallel
      const [messagesResult, profilesResult] = await Promise.all([
        supabase
          .from('chat_messages')
          .select('sender_id, message, is_read, created_at')
          .eq('is_from_admin', false)
          .order('created_at', { ascending: false })
          .limit(150),
        supabase
          .from('profiles')
          .select('id, email, full_name')
      ]);

      if (messagesResult.error) throw messagesResult.error;
      if (profilesResult.error) throw profilesResult.error;

      const chatMessages = messagesResult.data || [];
      const profiles = profilesResult.data || [];
      
      // Create profile lookup map for O(1) access
      const profileMap = new Map(profiles.map(p => [p.id, p]));

      const userMap = new Map<string, { lastMessage: string; lastTime: string; unread: number }>();
      
      chatMessages.forEach(msg => {
        const existing = userMap.get(msg.sender_id);
        if (existing) {
          if (!msg.is_read) existing.unread++;
        } else {
          userMap.set(msg.sender_id, { 
            lastMessage: msg.message,
            lastTime: msg.created_at,
            unread: msg.is_read ? 0 : 1 
          });
        }
      });

      const convos: UserConversation[] = [];
      userMap.forEach((value, key) => {
        const profile = profileMap.get(key);
        if (profile) {
          convos.push({
            user_id: key,
            email: profile.email,
            full_name: profile.full_name,
            last_message: value.lastMessage,
            last_message_time: value.lastTime,
            unread_count: value.unread,
          });
        }
      });

      convos.sort((a, b) => 
        new Date(b.last_message_time).getTime() - new Date(a.last_message_time).getTime()
      );

      setConversations(convos);
    } catch (error: any) {
      console.error('Error fetching conversations:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch messages for selected user - optimized
  const fetchUserMessages = async (userId: string) => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('id, sender_id, receiver_id, message, image_url, is_from_admin, is_read, created_at')
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      setMessages((data || []).reverse());

      // Mark as read in background
      supabase
        .from('chat_messages')
        .update({ is_read: true })
        .eq('sender_id', userId)
        .eq('is_from_admin', false)
        .eq('is_read', false)
        .then(() => {
          setConversations(prev => 
            prev.map(c => c.user_id === userId ? { ...c, unread_count: 0 } : c)
          );
        });
    } catch (error: any) {
      console.error('Error fetching messages:', error);
    }
  };

  // Upload image
  const handleImageUpload = async (file: File) => {
    if (!user || !selectedUser) return;
    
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
          receiver_id: selectedUser.user_id,
          message: newMessage.trim() || 'Sent an image',
          image_url: publicUrl,
          is_from_admin: true,
        });

      if (error) throw error;
      setNewMessage('');
      toast({ title: 'Image sent' });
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

  // Send message
  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedUser || !newMessage.trim()) return;

    setIsSending(true);
    try {
      const { error } = await supabase
        .from('chat_messages')
        .insert({
          sender_id: user.id,
          receiver_id: selectedUser.user_id,
          message: newMessage.trim(),
          is_from_admin: true,
        });

      if (error) throw error;
      setNewMessage('');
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

  // Store refs for stable real-time handlers
  const selectedUserRef = useRef(selectedUser);
  const conversationsRef = useRef(conversations);
  const notificationsEnabledRef = useRef(notificationsEnabled);

  useEffect(() => { selectedUserRef.current = selectedUser; }, [selectedUser]);
  useEffect(() => { conversationsRef.current = conversations; }, [conversations]);
  useEffect(() => { notificationsEnabledRef.current = notificationsEnabled; }, [notificationsEnabled]);

  // Initial fetch - only run once
  useEffect(() => {
    if (!user) return;
    fetchConversations();
  }, [user]);

  // Subscribe to real-time messages - stable subscription
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('admin-chat-component')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
        },
        (payload) => {
          const newMsg = payload.new as ChatMessage;
          const currentSelectedUser = selectedUserRef.current;
          
          if (currentSelectedUser && (newMsg.sender_id === currentSelectedUser.user_id || newMsg.receiver_id === currentSelectedUser.user_id)) {
            setMessages(prev => [...prev, newMsg]);
          }

          // Push notification for new user messages
          if (!newMsg.is_from_admin && notificationsEnabledRef.current) {
            const senderConvo = conversationsRef.current.find(c => c.user_id === newMsg.sender_id);
            sendNotification('New Support Message', {
              body: `${senderConvo?.full_name || senderConvo?.email || 'User'}: ${newMsg.message}`,
              tag: 'chat-message',
            });
          }

          // Update conversations list without full refetch
          if (!newMsg.is_from_admin) {
            setConversations(prev => {
              const existingIdx = prev.findIndex(c => c.user_id === newMsg.sender_id);
              if (existingIdx >= 0) {
                const updated = [...prev];
                updated[existingIdx] = {
                  ...updated[existingIdx],
                  last_message: newMsg.message,
                  last_message_time: newMsg.created_at,
                  unread_count: updated[existingIdx].unread_count + 1
                };
                return updated.sort((a, b) => 
                  new Date(b.last_message_time).getTime() - new Date(a.last_message_time).getTime()
                );
              }
              return prev;
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, sendNotification]);

  useEffect(() => {
    if (selectedUser) {
      fetchUserMessages(selectedUser.user_id);
    }
  }, [selectedUser]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const totalUnread = conversations.reduce((sum, c) => sum + c.unread_count, 0);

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

      <Card className="glass-card">
        <CardHeader className="py-4">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-primary" />
              Support Chat
              {totalUnread > 0 && (
                <Badge variant="destructive">{totalUnread} new</Badge>
              )}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant={showSearch ? "secondary" : "outline"}
                size="sm"
                onClick={() => {
                  setShowSearch(!showSearch);
                  if (showSearch) setSearchQuery('');
                }}
              >
                {showSearch ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              </Button>
              <Button
                variant={notificationsEnabled ? "secondary" : "outline"}
                size="sm"
                onClick={enableNotifications}
                className="gap-2"
              >
                <Bell className={`h-4 w-4 ${notificationsEnabled ? 'text-primary' : ''}`} />
                {notificationsEnabled ? 'Notifications On' : 'Enable Notifications'}
              </Button>
            </div>
          </div>
          {/* Search Input */}
          {showSearch && (
            <div className="mt-3">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={selectedUser ? "Search messages..." : "Search conversations or messages..."}
                className="w-full"
              />
              {searchQuery && (
                <p className="text-xs text-muted-foreground mt-1">
                  {selectedUser 
                    ? `Found ${filteredMessages.length} message${filteredMessages.length !== 1 ? 's' : ''}`
                    : `Found ${filteredConversations.length} conversation${filteredConversations.length !== 1 ? 's' : ''}`
                  }
                </p>
              )}
            </div>
          )}
        </CardHeader>
        <CardContent>
          {!selectedUser ? (
            <div className="space-y-2">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  <MessageCircle className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  {searchQuery ? <p>No conversations match your search</p> : <p>No conversations yet</p>}
                </div>
              ) : (
                filteredConversations.map((convo) => {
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
                    <button
                      key={convo.user_id}
                      onClick={() => setSelectedUser(convo)}
                      className="w-full p-3 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors text-left flex items-start gap-3"
                    >
                      <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                        <User className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-medium text-sm truncate">
                            {highlightText(convo.full_name || convo.email)}
                          </p>
                          {convo.unread_count > 0 && (
                            <Badge variant="destructive" className="text-xs">
                              {convo.unread_count}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">{highlightText(convo.email)}</p>
                        <p className="text-xs text-muted-foreground truncate mt-1">
                          {highlightText(convo.last_message)}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedUser(null);
                  setMessages([]);
                }}
                className="mb-2"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to conversations
              </Button>

              <div className="p-3 rounded-lg bg-muted/50">
                <p className="font-medium text-sm">{selectedUser.full_name || 'User'}</p>
                <p className="text-xs text-muted-foreground">{selectedUser.email}</p>
              </div>

              <ScrollArea className="h-64 border rounded-lg p-3" ref={scrollRef}>
                {filteredMessages.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8 text-sm">
                    {searchQuery ? 'No messages match your search' : 'No messages yet'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredMessages.map((msg) => {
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
                        <div
                          key={msg.id}
                          className={`flex ${msg.is_from_admin ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[80%] rounded-lg px-3 py-2 ${
                              msg.is_from_admin
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-muted text-foreground'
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
                            <p className="text-[10px] opacity-70 mt-1">
                              {new Date(msg.created_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>
                        </div>
                      );
                    })}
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
                      <span className="text-xs text-muted-foreground ml-1">User is typing...</span>
                    </div>
                  </div>
                )}
              </ScrollArea>

              <form onSubmit={sendMessage} className="flex gap-2">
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
                  }}
                  placeholder="Type your reply..."
                  className="flex-1"
                  disabled={isSending || isUploading}
                />
                <Button type="submit" size="icon" disabled={isSending || !newMessage.trim() || isUploading}>
                  {isSending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </form>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
