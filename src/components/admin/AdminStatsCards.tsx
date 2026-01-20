import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { Users, DollarSign, TrendingUp, Wallet, Activity, BarChart3 } from 'lucide-react';

interface Stats {
  totalUsers: number;
  totalDeposits: number;
  totalWithdrawals: number;
  activeInvestments: number;
  pendingTransactions: number;
  totalBalance: number;
}

export function AdminStatsCards() {
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    totalDeposits: 0,
    totalWithdrawals: 0,
    activeInvestments: 0,
    pendingTransactions: 0,
    totalBalance: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
    
    // Real-time subscription for stats updates
    const channel = supabase
      .channel('admin-stats')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, fetchStats)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, fetchStats)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_investments' }, fetchStats)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchStats = async () => {
    try {
      // Fetch all stats in parallel
      const [usersRes, depositsRes, withdrawalsRes, investmentsRes, pendingRes, balanceRes] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('transactions').select('amount').eq('type', 'deposit').eq('status', 'approved'),
        supabase.from('transactions').select('amount').eq('type', 'withdrawal').eq('status', 'approved'),
        supabase.from('user_investments').select('amount').eq('is_active', true),
        supabase.from('transactions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('profiles').select('balance, investment_returns'),
      ]);

      const totalDeposits = depositsRes.data?.reduce((sum, t) => sum + (t.amount || 0), 0) || 0;
      const totalWithdrawals = withdrawalsRes.data?.reduce((sum, t) => sum + (t.amount || 0), 0) || 0;
      const activeInvestments = investmentsRes.data?.reduce((sum, i) => sum + (i.amount || 0), 0) || 0;
      const totalBalance = balanceRes.data?.reduce((sum, p) => sum + (p.balance || 0) + (p.investment_returns || 0), 0) || 0;

      setStats({
        totalUsers: usersRes.count || 0,
        totalDeposits,
        totalWithdrawals,
        activeInvestments,
        pendingTransactions: pendingRes.count || 0,
        totalBalance,
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: 'Total Users',
      value: stats.totalUsers,
      icon: Users,
      color: 'text-blue-400',
      bgColor: 'bg-blue-400/10',
      format: (v: number) => v.toLocaleString(),
    },
    {
      title: 'Total Deposits',
      value: stats.totalDeposits,
      icon: DollarSign,
      color: 'text-success',
      bgColor: 'bg-success/10',
      format: (v: number) => `$${v.toLocaleString()}`,
    },
    {
      title: 'Total Withdrawals',
      value: stats.totalWithdrawals,
      icon: Wallet,
      color: 'text-destructive',
      bgColor: 'bg-destructive/10',
      format: (v: number) => `$${v.toLocaleString()}`,
    },
    {
      title: 'Active Investments',
      value: stats.activeInvestments,
      icon: TrendingUp,
      color: 'text-primary',
      bgColor: 'bg-primary/10',
      format: (v: number) => `$${v.toLocaleString()}`,
    },
    {
      title: 'Pending Transactions',
      value: stats.pendingTransactions,
      icon: Activity,
      color: 'text-warning',
      bgColor: 'bg-warning/10',
      format: (v: number) => v.toLocaleString(),
    },
    {
      title: 'Platform Balance',
      value: stats.totalBalance,
      icon: BarChart3,
      color: 'text-purple-400',
      bgColor: 'bg-purple-400/10',
      format: (v: number) => `$${v.toLocaleString()}`,
    },
  ];

  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[...Array(6)].map((_, i) => (
          <Card key={i} className="glass-card animate-pulse">
            <CardContent className="p-4">
              <div className="h-16 bg-muted rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
      {statCards.map((stat) => (
        <Card key={stat.title} className="glass-card hover:border-primary/50 transition-colors">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={`${stat.bgColor} p-2 rounded-lg`}>
                <stat.icon className={`h-5 w-5 ${stat.color}`} />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{stat.title}</p>
                <p className={`text-lg font-bold ${stat.color}`}>
                  {stat.format(stat.value)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
