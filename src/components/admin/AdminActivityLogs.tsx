import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { Activity, Search, RefreshCw, LogIn, LogOut, DollarSign, Settings, Shield } from 'lucide-react';

interface ActivityLog {
  id: string;
  user_id: string;
  action_type: string;
  description: string;
  ip_address: string | null;
  metadata: any;
  created_at: string;
  profiles?: {
    full_name: string | null;
    email: string;
  };
}

export function AdminActivityLogs() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      // Fetch logs without join, then enrich with profile data
      const { data, error } = await supabase
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);

      if (!error && data) {
        const enriched = await Promise.all(data.map(async (log) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, email')
            .eq('id', log.user_id)
            .single();
          return { ...log, profiles: profile || { full_name: null, email: 'Unknown' } };
        }));
        setLogs(enriched as ActivityLog[]);
      }
    } catch (error) {
      console.error('Error fetching logs:', error);
    }
    setLoading(false);
  };

  const getActionIcon = (actionType: string) => {
    if (actionType.includes('login')) return <LogIn className="h-4 w-4 text-green-500" />;
    if (actionType.includes('logout')) return <LogOut className="h-4 w-4 text-orange-500" />;
    if (actionType.includes('deposit') || actionType.includes('withdrawal')) return <DollarSign className="h-4 w-4 text-primary" />;
    if (actionType.includes('settings') || actionType.includes('profile')) return <Settings className="h-4 w-4 text-blue-500" />;
    if (actionType.includes('security') || actionType.includes('password')) return <Shield className="h-4 w-4 text-red-500" />;
    return <Activity className="h-4 w-4 text-muted-foreground" />;
  };

  const getActionColor = (actionType: string) => {
    if (actionType.includes('login')) return 'bg-green-500/20 text-green-500 border-green-500/30';
    if (actionType.includes('logout')) return 'bg-orange-500/20 text-orange-500 border-orange-500/30';
    if (actionType.includes('deposit')) return 'bg-primary/20 text-primary border-primary/30';
    if (actionType.includes('withdrawal')) return 'bg-red-500/20 text-red-500 border-red-500/30';
    if (actionType.includes('security') || actionType.includes('password')) return 'bg-purple-500/20 text-purple-500 border-purple-500/30';
    return 'bg-muted text-muted-foreground border-border';
  };

  const actionTypes = ['all', 'login', 'logout', 'deposit', 'withdrawal', 'web3', 'security', 'profile'];

  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.profiles?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.profiles?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.ip_address?.includes(searchTerm);
    
    const matchesFilter = filterType === 'all' || log.action_type.includes(filterType);
    
    return matchesSearch && matchesFilter;
  });

  return (
    <Card className="glass-card">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <CardTitle className="text-foreground flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            User Activity Logs
          </CardTitle>
          <Button variant="outline" size="sm" onClick={fetchLogs}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Search and Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by user, email, IP, or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-input"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {actionTypes.map(type => (
              <Button
                key={type}
                variant={filterType === type ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterType(type)}
                className="capitalize"
              >
                {type}
              </Button>
            ))}
          </div>
        </div>

        {/* Logs List */}
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Activity className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>No activity logs found</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[600px] overflow-y-auto">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="p-4 rounded-lg bg-secondary/50 border border-border hover:bg-secondary/80 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-1">{getActionIcon(log.action_type)}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-foreground">
                          {log.profiles?.full_name || log.profiles?.email || 'Unknown User'}
                        </span>
                        <Badge className={`${getActionColor(log.action_type)} text-xs`}>
                          {log.action_type.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{log.description}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        <span>{format(new Date(log.created_at), 'MMM dd, yyyy HH:mm:ss')}</span>
                        {log.ip_address && (
                          <span className="font-mono">IP: {log.ip_address}</span>
                        )}
                      </div>
                      {log.metadata && Object.keys(log.metadata).length > 0 && (
                        <div className="mt-2 p-2 rounded bg-background/50 text-xs font-mono">
                          {Object.entries(log.metadata).map(([key, value]) => (
                            <div key={key} className="flex gap-2">
                              <span className="text-muted-foreground">{key}:</span>
                              <span className="text-foreground break-all">{String(value)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        
        <p className="text-xs text-muted-foreground text-center">
          Showing {filteredLogs.length} of {logs.length} total logs
        </p>
      </CardContent>
    </Card>
  );
}
