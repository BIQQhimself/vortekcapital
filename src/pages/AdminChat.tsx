import { useState, useEffect, useRef, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { MessageCircle, Send, Loader2, User, ArrowLeft, Bell, Image, Search, X, MoreVertical, Trash2, Edit, Check, CheckCheck, Plus, Users } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useTypingIndicator } from '@/hooks/useTypingIndicator';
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

interface UserConversation {
  user_id: string;
  email: string;
  full_name: string | null;
  last_message: string;
  last_message_time: string;
  unread_count: number;
}

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
}

export default function AdminChatPage() {
  const [conversations, setConversations] = useState<UserConversation[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [editText, setEditText] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<ChatMessage | null>(null);
  const [showNewChatDialog, setShowNewChatDialog] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user, isAdmin, isModerator } = useAuth();
  const { toast } = useToast();
  const { requestPermission, sendNotification } = usePushNotifications();
  const { isOtherTyping, updateTypingStatus } = useTypingIndicator(user?.id, true, selectedUser?.user_id);
  const navigate = useNavigate();
  
  // Allow both admins and moderators to access chat
  const canAccessChat = isAdmin || isModerator;

  useEffect(() => {
    if (!canAccessChat) {
      navigate('/dashboard');
    }
  }, [canAccessChat, navigate]);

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

  // Filter users for new chat
  const filteredUsers = useMemo(() => {
    if (!userSearchQuery.trim()) return allUsers;
    const query = userSearchQuery.toLowerCase();
    return allUsers.filter(u =>
      u.email.toLowerCase().includes(query) ||
      (u.full_name && u.full_name.toLowerCase().includes(query))
    );
  }, [allUsers, userSearchQuery]);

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

  // Fetch all users for new chat
  const fetchAllUsers = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, full_name')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setAllUsers(data);
    }
  };

  // Fetch all conversations (grouped by user) - optimized with single query
  const fetchConversations = async () => {
    if (!user) return;
    setIsLoading(true);

    try {
      // Fetch conversations and profiles in parallel for speed
      const [messagesResult, profilesResult] = await Promise.all([
        supabase
          .from('chat_messages')
          .select('sender_id, receiver_id, message, is_read, created_at, is_from_admin')
          .order('created_at', { ascending: false })
          .limit(300),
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
        const userId = msg.is_from_admin ? msg.receiver_id : msg.sender_id;
        if (!userId) return;
        
        const existing = userMap.get(userId);
        if (existing) {
          if (!msg.is_from_admin && !msg.is_read) existing.unread++;
        } else {
          userMap.set(userId, { 
            lastMessage: msg.message,
            lastTime: msg.created_at,
            unread: (!msg.is_from_admin && !msg.is_read) ? 1 : 0 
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

  // Start new chat with a user
  const startNewChat = (userProfile: UserProfile) => {
    const existingConvo = conversations.find(c => c.user_id === userProfile.id);
    if (existingConvo) {
      setSelectedUser(existingConvo);
    } else {
      setSelectedUser({
        user_id: userProfile.id,
        email: userProfile.email,
        full_name: userProfile.full_name,
        last_message: '',
        last_message_time: new Date().toISOString(),
        unread_count: 0
      });
    }
    setShowNewChatDialog(false);
    setUserSearchQuery('');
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

  // Edit message
  const handleEditMessage = async () => {
    if (!editingMessage || !editText.trim()) return;

    try {
      const { error } = await supabase
        .from('chat_messages')
        .update({ message: editText.trim() })
        .eq('id', editingMessage.id);

      if (error) throw error;
      
      setMessages(prev => prev.map(m => 
        m.id === editingMessage.id ? { ...m, message: editText.trim() } : m
      ));
      toast({ title: 'Message updated' });
    } catch (error: any) {
      toast({ title: 'Error', description: 'Failed to edit message', variant: 'destructive' });
    } finally {
      setEditingMessage(null);
      setEditText('');
    }
  };

  // Delete message
  const handleDeleteMessage = async () => {
    if (!deleteConfirm) return;

    try {
      const { error } = await supabase
        .from('chat_messages')
        .delete()
        .eq('id', deleteConfirm.id);

      if (error) throw error;
      
      setMessages(prev => prev.filter(m => m.id !== deleteConfirm.id));
      toast({ title: 'Message deleted' });
    } catch (error: any) {
      toast({ title: 'Error', description: 'Failed to delete message', variant: 'destructive' });
    } finally {
      setDeleteConfirm(null);
    }
  };

  // Store refs for real-time handlers to avoid stale closures
  const selectedUserRef = useRef(selectedUser);
  const conversationsRef = useRef(conversations);
  const notificationsEnabledRef = useRef(notificationsEnabled);

  useEffect(() => { selectedUserRef.current = selectedUser; }, [selectedUser]);
  useEffect(() => { conversationsRef.current = conversations; }, [conversations]);
  useEffect(() => { notificationsEnabledRef.current = notificationsEnabled; }, [notificationsEnabled]);

  // Initial data fetch - only run once
  useEffect(() => {
    if (!user) return;
    fetchConversations();
    fetchAllUsers();
  }, [user]);

  // Subscribe to real-time messages - stable subscription
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('admin-chat-page')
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

            // Update conversations list for new user messages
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
          } else if (payload.eventType === 'UPDATE') {
            const updatedMsg = payload.new as ChatMessage;
            setMessages(prev => prev.map(m => m.id === updatedMsg.id ? updatedMsg : m));
          } else if (payload.eventType === 'DELETE') {
            const deletedMsg = payload.old as ChatMessage;
            setMessages(prev => prev.filter(m => m.id !== deletedMsg.id));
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

  if (!canAccessChat) return null;

  return (
    <DashboardLayout>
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

      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-display font-black text-foreground">Support Chat</h1>
            <p className="text-muted-foreground mt-1">Manage customer conversations</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowNewChatDialog(true)}
              className="gap-2"
            >
              <Plus className="h-4 w-4" />
              New Chat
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

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Conversations List */}
          <Card className="glass-card lg:col-span-1">
            <CardHeader className="py-4">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  Conversations
                  {totalUnread > 0 && (
                    <Badge variant="destructive">{totalUnread}</Badge>
                  )}
                </CardTitle>
                <Button
                  variant={showSearch ? "secondary" : "ghost"}
                  size="icon"
                  onClick={() => {
                    setShowSearch(!showSearch);
                    if (showSearch) setSearchQuery('');
                  }}
                >
                  {showSearch ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
                </Button>
              </div>
              {showSearch && (
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search conversations..."
                  className="mt-2"
                />
              )}
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[500px]">
                <div className="p-4 space-y-2">
                  {isLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : filteredConversations.length === 0 ? (
                    <div className="text-center text-muted-foreground py-8">
                      <MessageCircle className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>No conversations yet</p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3"
                        onClick={() => setShowNewChatDialog(true)}
                      >
                        Start a conversation
                      </Button>
                    </div>
                  ) : (
                    filteredConversations.map((convo) => (
                      <button
                        key={convo.user_id}
                        onClick={() => setSelectedUser(convo)}
                        className={`w-full p-3 rounded-lg transition-colors text-left flex items-start gap-3 ${
                          selectedUser?.user_id === convo.user_id 
                            ? 'bg-primary/20 border border-primary/30' 
                            : 'bg-secondary/50 hover:bg-secondary'
                        }`}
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
                          <p className="text-xs text-muted-foreground truncate">{convo.email}</p>
                          <p className="text-xs text-muted-foreground truncate mt-1">
                            {convo.last_message}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Chat Area */}
          <Card className="glass-card lg:col-span-2">
            <CardHeader className="py-4 border-b border-border">
              {selectedUser ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setSelectedUser(null);
                        setMessages([]);
                      }}
                      className="lg:hidden"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center">
                      <User className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{selectedUser.full_name || 'User'}</p>
                      <p className="text-xs text-muted-foreground">{selectedUser.email}</p>
                    </div>
                  </div>
                  <Button
                    variant={showSearch ? "secondary" : "ghost"}
                    size="icon"
                    onClick={() => {
                      setShowSearch(!showSearch);
                      if (showSearch) setSearchQuery('');
                    }}
                  >
                    {showSearch ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
                  </Button>
                </div>
              ) : (
                <div className="text-center text-muted-foreground py-4">
                  <MessageCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>Select a conversation or start a new one</p>
                </div>
              )}
              {showSearch && selectedUser && (
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search messages..."
                  className="mt-3"
                />
              )}
            </CardHeader>
            
            {selectedUser && (
              <CardContent className="p-0 flex flex-col h-[450px]">
                <ScrollArea className="flex-1 p-4" ref={scrollRef}>
                  {filteredMessages.length === 0 ? (
                    <div className="text-center text-muted-foreground py-8 text-sm">
                      {searchQuery ? 'No messages match your search' : 'No messages yet. Send the first message!'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredMessages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`flex ${msg.is_from_admin ? 'justify-end' : 'justify-start'} group`}
                        >
                          <div className="flex items-end gap-1">
                            {msg.is_from_admin && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                  >
                                    <MoreVertical className="h-3 w-3" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent>
                                  <DropdownMenuItem onClick={() => { setEditingMessage(msg); setEditText(msg.message); }}>
                                    <Edit className="h-4 w-4 mr-2" />
                                    Edit
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => setDeleteConfirm(msg)} className="text-destructive">
                                    <Trash2 className="h-4 w-4 mr-2" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                            <div
                              className={`max-w-[70%] rounded-lg px-3 py-2 ${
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
                              <div className="flex items-center gap-1 mt-1">
                                <p className="text-[10px] opacity-70">
                                  {new Date(msg.created_at).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </p>
                                {msg.is_from_admin && (
                                  msg.is_read ? (
                                    <CheckCheck className="h-3 w-3 text-blue-400" />
                                  ) : (
                                    <Check className="h-3 w-3 opacity-70" />
                                  )
                                )}
                              </div>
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
                        <span className="text-xs text-muted-foreground ml-1">User is typing...</span>
                      </div>
                    </div>
                  )}
                </ScrollArea>

                <div className="p-4 border-t border-border">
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
                      placeholder="Type your message..."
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
              </CardContent>
            )}
          </Card>
        </div>
      </div>

      {/* Edit Message Dialog */}
      <Dialog open={!!editingMessage} onOpenChange={() => { setEditingMessage(null); setEditText(''); }}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle>Edit Message</DialogTitle>
          </DialogHeader>
          <Input
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            placeholder="Edit your message..."
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => { setEditingMessage(null); setEditText(''); }}>
              Cancel
            </Button>
            <Button onClick={handleEditMessage} disabled={!editText.trim()}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle>Delete Message</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete this message? This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteMessage}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Chat Dialog */}
      <Dialog open={showNewChatDialog} onOpenChange={setShowNewChatDialog}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle>Start New Conversation</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              value={userSearchQuery}
              onChange={(e) => setUserSearchQuery(e.target.value)}
              placeholder="Search users by name or email..."
            />
            <ScrollArea className="h-64">
              <div className="space-y-2">
                {filteredUsers.map((userProfile) => (
                  <button
                    key={userProfile.id}
                    onClick={() => startNewChat(userProfile)}
                    className="w-full p-3 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors text-left flex items-center gap-3"
                  >
                    <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center">
                      <User className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">{userProfile.full_name || 'No Name'}</p>
                      <p className="text-xs text-muted-foreground">{userProfile.email}</p>
                    </div>
                  </button>
                ))}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
