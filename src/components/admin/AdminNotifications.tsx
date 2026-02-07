import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Bell, Send, Users, User } from 'lucide-react';
import { format } from 'date-fns';

interface UserProfile {
  id: string;
  full_name: string | null;
  email: string;
}

export function AdminNotifications() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [recentNotifications, setRecentNotifications] = useState<any[]>([]);
  const [sendToAll, setSendToAll] = useState(false);

  useEffect(() => {
    fetchUsers();
    fetchRecentNotifications();
  }, []);

  const fetchUsers = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .order('created_at', { ascending: false });
    if (data) setUsers(data);
  };

  const fetchRecentNotifications = async () => {
    const { data } = await supabase
      .from('user_notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);
    if (data) setRecentNotifications(data);
  };

  const sendNotification = async () => {
    if (!title.trim() || !message.trim()) {
      toast({ title: 'Error', description: 'Title and message are required', variant: 'destructive' });
      return;
    }

    if (!sendToAll && !selectedUserId) {
      toast({ title: 'Error', description: 'Select a user or send to all', variant: 'destructive' });
      return;
    }

    setSending(true);

    try {
      if (sendToAll) {
        // Send to all users
        const notifications = users.map(u => ({
          user_id: u.id,
          title: title.trim(),
          message: message.trim(),
          sent_by: user?.id || '',
        }));

        const { error } = await supabase.from('user_notifications').insert(notifications);
        if (error) throw error;

        toast({ title: 'Sent!', description: `Notification sent to ${users.length} users` });
      } else {
        // Send to single user
        const { error } = await supabase.from('user_notifications').insert({
          user_id: selectedUserId,
          title: title.trim(),
          message: message.trim(),
          sent_by: user?.id || '',
        });

        if (error) throw error;

        const targetUser = users.find(u => u.id === selectedUserId);
        toast({ title: 'Sent!', description: `Notification sent to ${targetUser?.full_name || targetUser?.email}` });
      }

      setTitle('');
      setMessage('');
      setSelectedUserId('');
      fetchRecentNotifications();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }

    setSending(false);
  };

  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-primary" />
          Send Notifications
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Recipient selector */}
        <div className="space-y-2">
          <Label>Recipient</Label>
          <div className="flex gap-2">
            <Button
              variant={sendToAll ? 'default' : 'outline'}
              size="sm"
              onClick={() => { setSendToAll(true); setSelectedUserId(''); }}
              className="gap-1"
            >
              <Users className="h-4 w-4" />
              All Users
            </Button>
            <Button
              variant={!sendToAll ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSendToAll(false)}
              className="gap-1"
            >
              <User className="h-4 w-4" />
              Specific User
            </Button>
          </div>

          {!sendToAll && (
            <Select value={selectedUserId} onValueChange={setSelectedUserId}>
              <SelectTrigger className="bg-input">
                <SelectValue placeholder="Select a user..." />
              </SelectTrigger>
              <SelectContent>
                {users.map(u => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.full_name || 'No Name'} — {u.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* Title */}
        <div className="space-y-2">
          <Label>Title</Label>
          <Input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Notification title..."
            className="bg-input"
          />
        </div>

        {/* Message */}
        <div className="space-y-2">
          <Label>Message</Label>
          <Textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Notification message..."
            rows={3}
            className="bg-input"
          />
        </div>

        {/* Send button */}
        <Button
          onClick={sendNotification}
          disabled={sending || !title.trim() || !message.trim()}
          className="w-full gap-2"
        >
          <Send className="h-4 w-4" />
          {sending ? 'Sending...' : sendToAll ? `Send to All (${users.length})` : 'Send Notification'}
        </Button>

        {/* Recent notifications */}
        {recentNotifications.length > 0 && (
          <div className="pt-4 border-t border-border">
            <p className="text-xs text-muted-foreground mb-3 uppercase tracking-wider">Recent Sent</p>
            <div className="space-y-2 max-h-[200px] overflow-y-auto">
              {recentNotifications.map(n => (
                <div key={n.id} className="p-2 rounded-lg bg-secondary/30 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-foreground truncate">{n.title}</span>
                    <Badge variant={n.is_read ? 'secondary' : 'default'} className="text-[10px] ml-2 flex-shrink-0">
                      {n.is_read ? 'Read' : 'Unread'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{n.message}</p>
                  <p className="text-[10px] text-muted-foreground/60 mt-1">
                    {format(new Date(n.created_at), 'MMM dd, HH:mm')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
