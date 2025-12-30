import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { ArrowUp, ArrowDown, TrendingUp } from "lucide-react";

interface BalanceChange {
  id: string;
  amount: number;
  change_type: string;
  expires_at: string;
}

export function BalanceCard() {
  const { profile } = useAuth();
  const [balanceChanges, setBalanceChanges] = useState<BalanceChange[]>([]);

  useEffect(() => {
    if (!profile) return;

    // Fetch active balance changes
    const fetchBalanceChanges = async () => {
      const { data } = await supabase
        .from('balance_changes')
        .select('*')
        .eq('user_id', profile.id)
        .gte('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });
      
      if (data) setBalanceChanges(data as BalanceChange[]);
    };

    fetchBalanceChanges();

    // Set up interval to refresh and clean up expired changes
    const interval = setInterval(fetchBalanceChanges, 10000);
    return () => clearInterval(interval);
  }, [profile]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(amount);
  };

  if (!profile) return null;

  const totalBalance = profile.balance + profile.investment_returns;

  return (
    <Card className="relative overflow-hidden glass-card gold-glow">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent" />
      
      <CardContent className="relative p-6 md:p-8">
        {/* Balance Change Indicators */}
        <div className="absolute top-4 right-4 flex flex-col gap-1">
          {balanceChanges.map((change) => (
            <div
              key={change.id}
              className="balance-change-indicator flex items-center gap-1 text-sm font-medium"
            >
              {change.change_type === 'credit' ? (
                <>
                  <ArrowUp className="h-4 w-4 text-success" />
                  <span className="text-success">+{formatCurrency(change.amount)}</span>
                </>
              ) : (
                <>
                  <ArrowDown className="h-4 w-4 text-destructive" />
                  <span className="text-destructive">-{formatCurrency(change.amount)}</span>
                </>
              )}
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground uppercase tracking-wider mb-1">
              Total Balance
            </p>
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-display font-black gold-text">
              {formatCurrency(totalBalance)}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border/50">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">
                Available Balance
              </p>
              <p className="text-xl font-bold text-foreground">
                {formatCurrency(profile.balance)}
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <TrendingUp className="h-3 w-3 text-success" />
                <p className="text-xs text-muted-foreground uppercase tracking-wider">
                  Investment Returns
                </p>
              </div>
              <p className="text-xl font-bold text-success">
                {formatCurrency(profile.investment_returns)}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
