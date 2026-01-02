import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Legend, Area, AreaChart } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { TrendingUp } from "lucide-react";
import { format, subDays, startOfDay } from "date-fns";

interface DailyData {
  date: string;
  deposits: number;
  withdrawals: number;
  profits: number;
}

const chartConfig = {
  deposits: {
    label: "Deposits",
    color: "hsl(142, 76%, 36%)",
  },
  withdrawals: {
    label: "Withdrawals",
    color: "hsl(0, 84%, 60%)",
  },
  profits: {
    label: "Profits",
    color: "hsl(45, 93%, 47%)",
  },
};

export function PlatformGrowthChart() {
  const [data, setData] = useState<DailyData[]>([]);
  const [loading, setLoading] = useState(true);
  const [totals, setTotals] = useState({ deposits: 0, withdrawals: 0, profits: 0 });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch all transactions
      const { data: transactions } = await supabase
        .from('transactions')
        .select('type, amount, status, created_at')
        .eq('status', 'approved')
        .order('created_at', { ascending: true });

      if (!transactions) return;

      // Group by date
      const dailyMap = new Map<string, DailyData>();
      let totalDeposits = 0;
      let totalWithdrawals = 0;
      let totalProfits = 0;

      // Initialize last 30 days
      for (let i = 29; i >= 0; i--) {
        const date = format(subDays(new Date(), i), 'MMM dd');
        dailyMap.set(date, { date, deposits: 0, withdrawals: 0, profits: 0 });
      }

      transactions.forEach((tx) => {
        const date = format(new Date(tx.created_at), 'MMM dd');
        const existing = dailyMap.get(date) || { date, deposits: 0, withdrawals: 0, profits: 0 };

        if (tx.type === 'deposit') {
          existing.deposits += tx.amount;
          totalDeposits += tx.amount;
        } else if (tx.type === 'withdrawal') {
          existing.withdrawals += tx.amount;
          totalWithdrawals += tx.amount;
        } else if (tx.type === 'return' || tx.type === 'referral_bonus') {
          existing.profits += tx.amount;
          totalProfits += tx.amount;
        }

        dailyMap.set(date, existing);
      });

      setData(Array.from(dailyMap.values()));
      setTotals({ deposits: totalDeposits, withdrawals: totalWithdrawals, profits: totalProfits });
    } catch (error) {
      console.error('Error fetching chart data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Card className="glass-card">
        <CardContent className="pt-6">
          <div className="h-[300px] flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle className="text-foreground flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-primary" />
          Platform Growth (Last 30 Days)
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Summary Cards */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/20">
            <p className="text-xs text-muted-foreground">Total Deposits</p>
            <p className="text-xl font-bold text-green-500">${totals.deposits.toLocaleString()}</p>
          </div>
          <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20">
            <p className="text-xs text-muted-foreground">Total Withdrawals</p>
            <p className="text-xl font-bold text-red-500">${totals.withdrawals.toLocaleString()}</p>
          </div>
          <div className="p-4 rounded-lg bg-primary/10 border border-primary/20">
            <p className="text-xs text-muted-foreground">Total Profits Paid</p>
            <p className="text-xl font-bold text-primary">${totals.profits.toLocaleString()}</p>
          </div>
        </div>

        {/* Chart */}
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <AreaChart data={data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="colorDeposits" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(142, 76%, 36%)" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="hsl(142, 76%, 36%)" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorWithdrawals" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(0, 84%, 60%)" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="hsl(0, 84%, 60%)" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorProfits" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(45, 93%, 47%)" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="hsl(45, 93%, 47%)" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis 
              dataKey="date" 
              stroke="hsl(var(--muted-foreground))"
              fontSize={12}
              tickLine={false}
              axisLine={false}
            />
            <YAxis 
              stroke="hsl(var(--muted-foreground))"
              fontSize={12}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value) => `$${value}`}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Legend />
            <Area 
              type="monotone" 
              dataKey="deposits" 
              stroke="hsl(142, 76%, 36%)" 
              fillOpacity={1}
              fill="url(#colorDeposits)"
              strokeWidth={2}
            />
            <Area 
              type="monotone" 
              dataKey="withdrawals" 
              stroke="hsl(0, 84%, 60%)" 
              fillOpacity={1}
              fill="url(#colorWithdrawals)"
              strokeWidth={2}
            />
            <Area 
              type="monotone" 
              dataKey="profits" 
              stroke="hsl(45, 93%, 47%)" 
              fillOpacity={1}
              fill="url(#colorProfits)"
              strokeWidth={2}
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
