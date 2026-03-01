import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Headphones } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useNotificationSound } from '@/hooks/useNotificationSound';
import { usePushNotifications } from '@/hooks/usePushNotifications';

const CHAT_POPUP_KEY = 'vortek_chat_last_popup';

export function UserChat() {
  const [unreadCount, setUnreadCount] = useState(0);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { playNotificationSound } = useNotificationSound();
  const { sendNotification } = usePushNotifications();

  useEffect(() => {
    if (!user) return;

    // Fetch unread count
    const fetchUnread = async () => {
      const { count } = await supabase
        .from('chat_messages')
        .select('*', { count: 'exact', head: true })
        .eq('receiver_id', user.id)
        .eq('is_read', false);
      setUnreadCount(count || 0);
    };
    fetchUnread();

    // Auto-navigate on first visit of the day
    const lastPopup = localStorage.getItem(CHAT_POPUP_KEY);
    const today = new Date().toDateString();
    if (lastPopup !== today) {
      localStorage.setItem(CHAT_POPUP_KEY, today);
    }

    // Real-time subscription for unread badge + push notifications
    const channel = supabase
      .channel('user-chat-badge')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, (payload) => {
        const msg = payload.new as any;
        if (msg.is_from_admin && msg.receiver_id === user.id) {
          setUnreadCount(prev => prev + 1);
          playNotificationSound();
          sendNotification('New message from Support', { body: msg.message, tag: 'chat-message' });
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user, playNotificationSound, sendNotification]);

  if (!user) return null;

  return (
    <Button
      className="fixed bottom-4 right-4 h-14 w-14 rounded-full shadow-lg z-40 p-0 overflow-hidden"
      onClick={() => navigate('/chat')}
    >
      <div className="w-full h-full bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center">
        <div className="w-10 h-10 rounded-full bg-background/20 flex items-center justify-center">
          <Headphones className="h-5 w-5 text-primary-foreground" />
        </div>
      </div>
      {unreadCount > 0 && (
        <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </Button>
  );
}
