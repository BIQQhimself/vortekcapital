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
    { title: 'Total users',         value: stats.totalUsers,           icon: Users,     accent: 'text-foreground',      format: (v: number) => v.toLocaleString() },
    { title: 'Approved deposits',   value: stats.totalDeposits,        icon: DollarSign, accent: 'text-success',         format: (v: number) => `$${v.toLocaleString()}` },
    { title: 'Approved withdrawals',value: stats.totalWithdrawals,     icon: Wallet,    accent: 'text-destructive',     format: (v: number) => `$${v.toLocaleString()}` },
    { title: 'Active capital',      value: stats.activeInvestments,    icon: TrendingUp, accent: 'text-accent',          format: (v: number) => `$${v.toLocaleString()}` },
    { title: 'Pending review',      value: stats.pendingTransactions,  icon: Activity,  accent: 'text-warning',         format: (v: number) => v.toLocaleString() },
    { title: 'Platform AUM',        value: stats.totalBalance,         icon: BarChart3, accent: 'prestige-text',        format: (v: number) => `$${v.toLocaleString()}` },
  ];

  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="prestige-card h-24 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      {statCards.map((stat) => (
        <div key={stat.title} className="prestige-card group p-4 hover:-translate-y-0.5 transition-transform">
          <div className="flex items-center justify-between">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{stat.title}</p>
            <stat.icon className="h-3.5 w-3.5 text-accent/80" />
          </div>
          <p className={`mt-3 text-xl font-display font-bold tabular-nums ${stat.accent}`}>
            {stat.format(stat.value)}
          </p>
          <div className="mt-2 h-[2px] bg-gradient-to-r from-accent/40 via-accent/20 to-transparent rounded-full" />
        </div>
      ))}
    </div>
  );
}
