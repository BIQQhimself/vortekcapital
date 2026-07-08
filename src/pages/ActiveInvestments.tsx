import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { TrendingUp, Clock, DollarSign, BarChart3, RefreshCw, Zap, XCircle, Timer } from "lucide-react";
import { format, differenceInDays, differenceInHours } from "date-fns";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { AreaChart, Area, XAxis, YAxis, Line, ComposedChart } from "recharts";
import { VideoBackground } from "@/components/layout/VideoBackground";

interface Investment {
  id: string;
  amount: number;
  start_date: string;
  end_date: string;
  total_earned: number;
  is_active: boolean;
  auto_reinvest?: boolean;
  plan: {
    name: string;
    daily_return_rate: number;
    duration_days: number;
  };
}

export default function ActiveInvestments() {
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const { user, profile, refreshProfile } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (user) fetchInvestments();
  }, [user]);

  // Tick every 30s so countdowns stay fresh
  useEffect(() => {
    const t = setInterval(() => setTick(v => v + 1), 30_000);
    return () => clearInterval(t);
  }, []);


  const fetchInvestments = async () => {
    const { data, error } = await supabase
      .from('user_investments')
      .select(`
        *,
        plan:investment_plans(name, daily_return_rate, duration_days)
      `)
      .eq('user_id', user?.id)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setInvestments(data as any);
    }
    setLoading(false);
  };

  const getTimeRemaining = (endDate: string) => {
    const end = new Date(endDate);
    const now = new Date();
    
    if (end <= now) return "Completed";
    
    const days = differenceInDays(end, now);
    const hours = differenceInHours(end, now) % 24;
    
    if (days > 0) {
      return `${days}d ${hours}h remaining`;
    }
    return `${hours}h remaining`;
  };

  const getProgress = (startDate: string, endDate: string) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const now = new Date();
    
    const total = end.getTime() - start.getTime();
    const elapsed = now.getTime() - start.getTime();
    
    return Math.min(100, Math.max(0, (elapsed / total) * 100));
  };

  // Next daily credit runs at 00:00 UTC by cron
  const getNextCreditIn = () => {
    void tick; // subscribe to tick updates
    const now = new Date();
    const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
    const ms = next.getTime() - now.getTime();
    const h = Math.floor(ms / 3_600_000);
    const m = Math.floor((ms % 3_600_000) / 60_000);
    return `${h}h ${m}m`;
  };

  const handleToggleReinvest = async (id: string, enabled: boolean) => {
    setBusyId(id);
    const { error } = await (supabase.rpc as any)('toggle_auto_reinvest', {
      p_investment_id: id, p_enabled: enabled,
    });
    setBusyId(null);
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: enabled ? "Auto-reinvest enabled" : "Auto-reinvest disabled" });
    setInvestments(prev => prev.map(i => i.id === id ? { ...i, auto_reinvest: enabled } : i));
  };

  const handleCancel = async (id: string) => {
    setBusyId(id);
    const { data, error } = await (supabase.rpc as any)('cancel_investment', { p_investment_id: id });
    setBusyId(null);
    if (error) return toast({ title: "Cancellation failed", description: error.message, variant: "destructive" });
    toast({ title: "Investment cancelled", description: `$${Number(data).toLocaleString()} principal refunded. 20% penalty applied to accrued returns.` });
    await refreshProfile();
    await fetchInvestments();
  };

  const generateChartData = (investment: Investment) => {
    const dailyReturn = investment.amount * (investment.plan.daily_return_rate / 100);
    const start = new Date(investment.start_date).getTime();
    const now = Date.now();
    const elapsedDays = Math.max(0, Math.min(investment.plan.duration_days, Math.floor((now - start) / (1000 * 60 * 60 * 24))));
    const data = [] as { day: string; earned: number; projected: number }[];
    for (let i = 0; i <= investment.plan.duration_days; i++) {
      const projected = dailyReturn * i;
      const earned = i <= elapsedDays ? projected : null;
      data.push({
        day: `D${i}`,
        earned: earned as any,
        projected,
      });
    }
    return data;
  };

  const chartConfig = {
    earned: { label: "Earned", color: "hsl(var(--accent))" },
    projected: { label: "Projected", color: "hsl(var(--primary))" },
  };

  const totalInvested = investments.filter(i => i.is_active).reduce((sum, i) => sum + i.amount, 0);
  const totalEarned = investments.reduce((sum, i) => sum + (i.total_earned || 0), 0);

  return (
    <DashboardLayout>
      <VideoBackground />
      <div className="space-y-6 relative z-10">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-black text-foreground">Active Investments</h1>
          <p className="text-muted-foreground mt-1">Track your investment progress and earnings</p>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="glass-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-primary/20">
                  <DollarSign className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Invested</p>
                  <p className="text-2xl font-bold gold-text">${totalInvested.toLocaleString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-green-500/20">
                  <TrendingUp className="h-6 w-6 text-green-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Earned</p>
                  <p className="text-2xl font-bold text-green-500">${totalEarned.toLocaleString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-blue-500/20">
                  <BarChart3 className="h-6 w-6 text-blue-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Investment Returns</p>
                  <p className="text-2xl font-bold text-blue-500">${profile?.investment_returns?.toLocaleString() || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Investments List */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
          </div>
        ) : investments.length === 0 ? (
          <Card className="glass-card">
            <CardContent className="py-12 text-center">
              <TrendingUp className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
              <h3 className="text-lg font-medium text-foreground mb-2">No Active Investments</h3>
              <p className="text-muted-foreground">Start investing to see your progress here</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {investments.map((investment) => (
              <Card key={investment.id} className="glass-card overflow-hidden">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-foreground flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-primary" />
                      {investment.plan.name}
                    </CardTitle>
                    <Badge className={investment.is_active ? 'bg-green-500/20 text-green-500' : 'bg-muted text-muted-foreground'}>
                      {investment.is_active ? 'Active' : 'Completed'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Invested</p>
                      <p className="text-lg font-bold gold-text">${investment.amount.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Daily Return</p>
                      <p className="text-lg font-bold text-foreground">{investment.plan.daily_return_rate}%</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Earned So Far</p>
                      <p className="text-lg font-bold text-green-500">${(investment.total_earned || 0).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Expected Total</p>
                      <p className="text-lg font-bold text-primary">
                        ${(investment.amount * (1 + (investment.plan.daily_return_rate / 100) * investment.plan.duration_days)).toFixed(0)}
                      </p>
                    </div>
                  </div>

                  {/* Progress */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {getTimeRemaining(investment.end_date)}
                      </span>
                      <span className="text-foreground">
                        {getProgress(investment.start_date, investment.end_date).toFixed(0)}% Complete
                      </span>
                    </div>
                    <Progress value={getProgress(investment.start_date, investment.end_date)} className="h-2" />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{format(new Date(investment.start_date), 'MMM dd, yyyy')}</span>
                      <span>{format(new Date(investment.end_date), 'MMM dd, yyyy')}</span>
                    </div>
                  </div>

                  {/* Chart */}
                  <div className="h-56">
                    <ChartContainer config={chartConfig}>
                      <ComposedChart data={generateChartData(investment)}>
                        <defs>
                          <linearGradient id={`gradient-${investment.id}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="hsl(var(--accent))" stopOpacity={0.45} />
                            <stop offset="95%" stopColor="hsl(var(--accent))" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="day" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                        <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Area
                          type="monotone"
                          dataKey="earned"
                          stroke="hsl(var(--accent))"
                          strokeWidth={2}
                          fillOpacity={1}
                          fill={`url(#gradient-${investment.id})`}
                          connectNulls
                        />
                        <Line
                          type="monotone"
                          dataKey="projected"
                          stroke="hsl(var(--primary))"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                          dot={false}
                        />
                      </ComposedChart>
                    </ChartContainer>
                  </div>

                  {/* Lifecycle controls */}
                  {investment.is_active && (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4 border-t border-border/50">
                      <div className="flex items-center gap-4 flex-wrap">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Timer className="h-3.5 w-3.5 text-accent" />
                          <span>Next credit in <span className="text-foreground font-semibold num">{getNextCreditIn()}</span></span>
                        </div>
                        <div className="flex items-center gap-2">
                          <RefreshCw className={`h-3.5 w-3.5 ${investment.auto_reinvest ? 'text-accent' : 'text-muted-foreground'}`} />
                          <span className="text-xs text-muted-foreground">Auto-reinvest at maturity</span>
                          <Switch
                            checked={!!investment.auto_reinvest}
                            disabled={busyId === investment.id}
                            onCheckedChange={(v) => handleToggleReinvest(investment.id, v)}
                          />
                        </div>
                      </div>

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm" disabled={busyId === investment.id}
                            className="border-destructive/40 text-destructive hover:bg-destructive/10">
                            <XCircle className="h-4 w-4 mr-1.5" /> Cancel early
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Cancel this investment?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Your <span className="text-foreground font-semibold">${investment.amount.toLocaleString()}</span> principal will be refunded instantly to your available balance.
                              A <span className="text-destructive font-semibold">20% penalty</span> will be applied to accrued returns
                              (${((investment.total_earned || 0) * 0.2).toFixed(2)} forfeited).
                              This cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Keep investment</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleCancel(investment.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                              <Zap className="h-4 w-4 mr-1.5" /> Cancel & refund
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
