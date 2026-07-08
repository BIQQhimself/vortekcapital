import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { ArrowUp, ArrowDown, TrendingUp, Lock, AlertTriangle, Eye, EyeOff } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { Button } from "@/components/ui/button";
import { LivePulse } from "@/components/fx/LivePulse";
import { DigitRoll } from "@/components/fx/DigitRoll";
import { SpotlightCard } from "@/components/fx/SpotlightCard";

interface BalanceChange {
  id: string;
  amount: number;
  change_type: string;
  expires_at: string;
}

export function BalanceCard() {
  const { profile } = useAuth();
  const [balanceChanges, setBalanceChanges] = useState<BalanceChange[]>([]);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!profile) return;
    const fetchBalanceChanges = async () => {
      const { data } = await supabase
        .from("balance_changes")
        .select("*")
        .eq("user_id", profile.id)
        .gte("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false });
      if (data) setBalanceChanges(data as BalanceChange[]);
    };
    fetchBalanceChanges();
    const interval = setInterval(fetchBalanceChanges, 10000);
    return () => clearInterval(interval);
  }, [profile]);

  const fmt = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(n);

  if (!profile) return null;

  const totalBalance = profile.balance + profile.investment_returns;
  const isLocked = (profile as any).balance_locked;

  // Synthetic equity curve for visual depth
  const equity = Array.from({ length: 30 }, (_, i) => ({
    v: Math.max(0, totalBalance - (29 - i) * (totalBalance / 90) + Math.sin(i / 2) * (totalBalance / 50)),
  }));

  const mask = (s: string) => s.replace(/[\d]/g, "•");

  return (
    <Card className={`icy-crystal aura-ring relative overflow-hidden rounded-2xl border-0 ${isLocked ? "!border !border-destructive/50" : ""}`}>
      {/* Icy glint sweep */}
      <div className="icy-glint" />
      {/* Crystal facets */}
      <div className="icy-facet" style={{ top: "-30%", left: "-10%", width: "60%", height: "80%", transform: "rotate(18deg)" }} />
      <div className="icy-facet" style={{ bottom: "-25%", right: "-15%", width: "55%", height: "70%", transform: "rotate(-24deg)", opacity: 0.5 }} />
      <div className="icy-facet" style={{ top: "10%", right: "10%", width: "25%", height: "40%", transform: "rotate(45deg)", opacity: 0.35 }} />

      {/* Aurora bloom */}
      <div className="pointer-events-none absolute -right-24 -top-24 w-80 h-80 rounded-full bg-[hsl(190_80%_60%_/_0.18)] blur-3xl" />
      <div className="pointer-events-none absolute -left-20 -bottom-24 w-72 h-72 rounded-full bg-accent/12 blur-3xl" />

      {/* Equity chart backdrop */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 opacity-40 z-[1]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={equity}>
            <defs>
              <linearGradient id="balGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(190 80% 70%)" stopOpacity={0.5} />
                <stop offset="100%" stopColor="hsl(190 80% 70%)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area type="monotone" dataKey="v" stroke="hsl(190 80% 75%)" strokeWidth={1.5} fill="url(#balGrad)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {isLocked && (
        <div className="absolute top-0 left-0 right-0 bg-destructive/90 text-destructive-foreground px-4 py-2 flex items-center gap-2 z-20">
          <Lock className="h-4 w-4" />
          <span className="text-sm font-medium">Your balance is currently frozen</span>
          <AlertTriangle className="h-4 w-4 ml-auto animate-pulse" />
        </div>
      )}

      <SpotlightCard className="rounded-2xl">
      <CardContent className={`relative p-6 md:p-8 ${isLocked ? "pt-14" : ""}`}>
        {/* Change indicators */}
        <div className="absolute top-4 right-4 flex flex-col gap-1 z-10">
          {balanceChanges.map((c) => (
            <div key={c.id} className="balance-change-indicator flex items-center gap-1 text-sm font-medium">
              {c.change_type === "credit" ? (
                <><ArrowUp className="h-4 w-4 text-success" /><span className="text-success num">+{fmt(c.amount)}</span></>
              ) : (
                <><ArrowDown className="h-4 w-4 text-destructive" /><span className="text-destructive num">-{fmt(c.amount)}</span></>
              )}
            </div>
          ))}
        </div>

        <div className="relative z-10 space-y-5">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Total portfolio</span>
            <div className="flex items-center gap-2">
              <LivePulse label="LIVE" tone="success" />
              <Button size="icon" variant="ghost" onClick={() => setHidden((v) => !v)} className="h-7 w-7 text-muted-foreground hover:text-accent">
                {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <div>
            <h2 className={`text-4xl md:text-5xl lg:text-6xl font-display font-bold num ${isLocked ? "text-muted-foreground" : "gold-text"}`}>
              {hidden ? mask(fmt(totalBalance)) : (
                <DigitRoll value={totalBalance} prefix="$" decimals={2} flash />
              )}
            </h2>
            <p className="text-[11px] uppercase tracking-widest text-muted-foreground mt-2">
              Updated in real time · on-chain verified
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border/60">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Available</p>
              <p className={`text-lg lg:text-xl font-display font-bold num ${isLocked ? "text-muted-foreground" : "text-foreground"}`}>
                {hidden ? mask(fmt(profile.balance)) : fmt(profile.balance)}
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 mb-1">
                <TrendingUp className={`h-3 w-3 ${isLocked ? "text-muted-foreground" : "text-success"}`} />
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Investment returns</p>
              </div>
              <p className={`text-lg lg:text-xl font-display font-bold num ${isLocked ? "text-muted-foreground" : "text-success"}`}>
                {hidden ? mask(fmt(profile.investment_returns)) : fmt(profile.investment_returns)}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
      </SpotlightCard>
    </Card>
  );
}

