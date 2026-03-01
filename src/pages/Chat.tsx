import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Send, Loader2, Image, Search, Headphones, ArrowLeft } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useTypingIndicator } from '@/hooks/useTypingIndicator';
import { useNotificationSound } from '@/hooks/useNotificationSound';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { TypingWelcome } from '@/components/chat/TypingWelcome';
import { useNavigate } from 'react-router-dom';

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

export default function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { isOtherTyping, updateTypingStatus } = useTypingIndicator(user?.id, false);
  const { playNotificationSound } = useNotificationSound();
  const { requestPermission, sendNotification } = usePushNotifications();

  useEffect(() => {
    requestPermission();
  }, [requestPermission]);

  const filteredMessages = useMemo(() => {
    if (!searchQuery.trim()) return messages;
    const query = searchQuery.toLowerCase();
    return messages.filter(msg => msg.message.toLowerCase().includes(query));
  }, [messages, searchQuery]);

  const fetchMessages = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('id, sender_id, receiver_id, message, image_url, is_from_admin, is_read, created_at')
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      setMessages((data || []).reverse());
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const markAsRead = async () => {
    if (!user) return;
    await supabase
      .from('chat_messages')
      .update({ is_read: true })
      .eq('receiver_id', user.id)
      .eq('is_read', false);
  };

  const handleImageUpload = async (file: File) => {
    if (!user) return;
    setIsUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from('chat-attachments').upload(fileName, file);
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('chat-attachments').getPublicUrl(fileName);
      const { error } = await supabase.from('chat_messages').insert({
        sender_id: user.id, receiver_id: null, message: newMessage.trim() || 'Sent an image',
        image_url: publicUrl, is_from_admin: false,
      });
      if (error) throw error;
      setNewMessage('');
      sendChatNotification('Sent an image');
      toast({ title: 'Image sent' });
    } catch (error: any) {
      toast({ title: 'Upload failed', description: error.message, variant: 'destructive' });
    } finally {
      setIsUploading(false);
    }
  };

  const sendChatNotification = async (messageContent: string) => {
    try {
      let locationData: { country?: string; city?: string } = {};
      try {
        const geoResponse = await fetch('https://ipapi.co/json/');
        if (geoResponse.ok) {
          const geoData = await geoResponse.json();
          locationData = { country: geoData.country_name, city: geoData.city };
        }
      } catch {}
      await supabase.functions.invoke('send-admin-notification', {
        body: { type: 'chat_message', data: { userEmail: user?.email, userName: user?.user_metadata?.full_name || user?.email, message: messageContent, timestamp: new Date().toISOString(), ...locationData } },
      });
    } catch {}
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newMessage.trim()) return;
    setIsSending(true);
    try {
      const { error } = await supabase.from('chat_messages').insert({
        sender_id: user.id, receiver_id: null, message: newMessage.trim(), is_from_admin: false,
      });
      if (error) throw error;
      setNewMessage('');
      sendChatNotification(newMessage.trim());
    } catch {
      toast({ title: 'Error', description: 'Failed to send message', variant: 'destructive' });
    } finally {
      setIsSending(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    fetchMessages();
    const channel = supabase
      .channel('user-chat-page')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          const newMsg = payload.new as ChatMessage;
          if (newMsg.sender_id === user.id || newMsg.receiver_id === user.id) {
            setMessages(prev => [...prev, newMsg]);
            if (newMsg.is_from_admin) {
              playNotificationSound();
              sendNotification('New message from Support', { body: newMsg.message, tag: 'chat-message' });
            }
          }
        } else if (payload.eventType === 'UPDATE') {
          const updatedMsg = payload.new as ChatMessage;
          setMessages(prev => prev.map(msg => msg.id === updatedMsg.id ? updatedMsg : msg));
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, playNotificationSound, sendNotification]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => { markAsRead(); }, []);

  const highlightText = (text: string) => {
    if (!searchQuery.trim()) return text;
    const regex = new RegExp(`(${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, i) =>
      regex.test(part) ? <mark key={i} className="bg-yellow-300 text-black rounded px-0.5">{part}</mark> : part
    );
  };

  return (
    <DashboardLayout>
      <input type="file" ref={fileInputRef} className="hidden" accept="image/*"
        onChange={(e) => { const file = e.target.files?.[0]; if (file) { handleImageUpload(file); e.target.value = ''; } }} />

      <div className="max-w-3xl mx-auto h-[calc(100vh-8rem)] flex flex-col">
        {/* Header */}
        <div className="flex items-center gap-3 pb-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <Headphones className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">Support Chat</h1>
            <p className="text-xs text-muted-foreground">We typically reply within minutes</p>
          </div>
          <Button variant="ghost" size="icon" className="ml-auto" onClick={() => setShowSearch(!showSearch)}>
            <Search className="h-4 w-4" />
          </Button>
        </div>

        {showSearch && (
          <div className="py-2">
            <Input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search messages..." className="h-8 text-sm" />
            {searchQuery && <p className="text-xs text-muted-foreground mt-1">Found {filteredMessages.length} message{filteredMessages.length !== 1 ? 's' : ''}</p>}
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 min-h-0 py-4 overflow-y-auto" ref={scrollRef}>
          {isLoading ? (
            <div className="flex items-center justify-center h-full"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : filteredMessages.length === 0 ? (
            searchQuery ? (
              <div className="text-center text-muted-foreground text-sm py-8"><p>No messages match your search</p></div>
            ) : (
              <TypingWelcome />
            )
          ) : (
            <div className="space-y-3">
              {filteredMessages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.is_from_admin ? 'justify-start' : 'justify-end'}`}>
                  <div className={`max-w-[75%] rounded-lg px-3 py-2 ${msg.is_from_admin ? 'bg-muted text-foreground' : 'bg-primary text-primary-foreground'}`}>
                    {msg.image_url && (
                      <a href={msg.image_url} target="_blank" rel="noopener noreferrer">
                        <img src={msg.image_url} alt="Attachment" className="max-w-full rounded-md mb-2 cursor-pointer hover:opacity-90" />
                      </a>
                    )}
                    <p className="text-sm break-words">{highlightText(msg.message)}</p>
                    <div className="flex items-center gap-1 mt-1">
                      <p className="text-[10px] opacity-70">{new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                      {!msg.is_from_admin && (
                        msg.is_read ? (
                          <span className="text-[10px] text-blue-400">✓✓</span>
                        ) : (
                          <span className="text-[10px] opacity-70">✓</span>
                        )
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {isOtherTyping && (
                <div className="flex justify-start">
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
            </div>
          )}
        </div>

        {/* Input */}
        <form onSubmit={sendMessage} className="pt-3 border-t border-border">
          <div className="flex gap-2">
            <Button type="button" size="icon" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
              {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Image className="h-4 w-4" />}
            </Button>
            <Input value={newMessage} onChange={(e) => { setNewMessage(e.target.value); updateTypingStatus(); }}
              placeholder="Type a message..." className="flex-1" disabled={isSending || isUploading} />
            <Button type="submit" size="icon" disabled={isSending || !newMessage.trim() || isUploading}>
              {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
