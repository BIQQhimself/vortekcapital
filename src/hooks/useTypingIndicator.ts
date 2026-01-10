import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface TypingUser {
  user_id: string;
  is_admin: boolean;
  last_typed: string;
}

export function useTypingIndicator(userId: string | undefined, isAdmin: boolean, targetUserId?: string) {
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastTypedRef = useRef<number>(0);

  // Update typing status with debounce
  const updateTypingStatus = useCallback(async () => {
    if (!userId) return;
    
    const now = Date.now();
    // Throttle to every 2 seconds
    if (now - lastTypedRef.current < 2000) return;
    lastTypedRef.current = now;

    try {
      // Upsert typing status
      await supabase
        .from('chat_typing')
        .upsert({
          user_id: userId,
          is_admin: isAdmin,
          last_typed: new Date().toISOString(),
        }, { onConflict: 'user_id' });
    } catch (error) {
      console.error('Error updating typing status:', error);
    }

    // Clear typing status after 3 seconds of no typing
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(async () => {
      try {
        await supabase
          .from('chat_typing')
          .delete()
          .eq('user_id', userId);
      } catch (error) {
        console.error('Error clearing typing status:', error);
      }
    }, 3000);
  }, [userId, isAdmin]);

  // Subscribe to typing changes
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel('typing-indicators')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chat_typing',
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const typingUser = payload.new as TypingUser;
            // Don't show own typing indicator
            if (typingUser.user_id === userId) return;
            
            // For user chat: only show admin typing
            // For admin chat: only show specific user typing
            if (!isAdmin && !typingUser.is_admin) return;
            if (isAdmin && targetUserId && typingUser.user_id !== targetUserId) return;
            
            setTypingUsers(prev => {
              const existing = prev.find(u => u.user_id === typingUser.user_id);
              if (existing) {
                return prev.map(u => u.user_id === typingUser.user_id ? typingUser : u);
              }
              return [...prev, typingUser];
            });
          } else if (payload.eventType === 'DELETE') {
            const oldUser = payload.old as { user_id: string };
            setTypingUsers(prev => prev.filter(u => u.user_id !== oldUser.user_id));
          }
        }
      )
      .subscribe();

    // Cleanup on unmount
    return () => {
      supabase.removeChannel(channel);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      // Clear own typing status
      supabase
        .from('chat_typing')
        .delete()
        .eq('user_id', userId);
    };
  }, [userId, isAdmin, targetUserId]);

  // Filter out stale typing indicators (older than 5 seconds)
  const activeTypingUsers = typingUsers.filter(u => {
    const lastTyped = new Date(u.last_typed).getTime();
    return Date.now() - lastTyped < 5000;
  });

  const isOtherTyping = activeTypingUsers.length > 0;

  return {
    isOtherTyping,
    typingUsers: activeTypingUsers,
    updateTypingStatus,
  };
}
