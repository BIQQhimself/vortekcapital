import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

const VISITOR_KEY = 'vortek_visitor_notified';
const VISIT_COOLDOWN = 24 * 60 * 60 * 1000; // 24 hours

export function useVisitorTracking() {
  const { user, profile } = useAuth();

  useEffect(() => {
    if (!user) return;

    const checkAndNotify = async () => {
      const lastNotified = localStorage.getItem(VISITOR_KEY);
      const now = Date.now();

      // Only notify once per 24 hours per visitor
      if (lastNotified && now - parseInt(lastNotified) < VISIT_COOLDOWN) {
        return;
      }

      try {
        await supabase.functions.invoke('send-admin-notification', {
          body: {
            type: 'visit',
            data: {
              userEmail: profile?.email || user.email,
              userName: profile?.full_name || 'User',
              page: window.location.pathname,
              language: navigator.language,
              timestamp: new Date().toLocaleString()
            }
          }
        });

        localStorage.setItem(VISITOR_KEY, now.toString());
      } catch (error) {
        console.error('Error sending visit notification:', error);
      }
    };

    // Delay to avoid spam on rapid page loads
    const timeout = setTimeout(checkAndNotify, 3000);
    return () => clearTimeout(timeout);
  }, [user, profile]);
}
