import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BalanceCard } from "@/components/dashboard/BalanceCard";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { TradingChart } from "@/components/dashboard/TradingChart";
import { StatTile } from "@/components/dashboard/StatTile";
import { PullToRefresh } from "@/components/layout/PullToRefresh";
import { useAuth } from "@/contexts/AuthContext";
import { VideoBackground } from "@/components/layout/VideoBackground";
import { useCallback, useEffect, useState } from "react";
import { TrendingUp, Activity, Banknote, Clock } from "lucide-react";

export default function Dashboard() {
  const { profile, refreshProfile } = useAuth();
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const handleRefresh = useCallback(async () => {
    await refreshProfile();
    await new Promise((r) => setTimeout(r, 500));
  }, [refreshProfile]);

  const fmt = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(n);

  return (
    <DashboardLayout>
      <VideoBackground />
      <PullToRefresh onRefresh={handleRefresh}>
        <div className="space-y-6 relative z-10">
          {/* Terminal header */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="eyebrow">Account · Live</span>
              <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground mt-2">
                Welcome back, <span className="prestige-text">{profile?.full_name?.split(" ")[0] || "Investor"}</span>
              </h1>
              <p className="text-muted-foreground text-sm mt-1">Here is your portfolio overview — updated in real time.</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] uppercase tracking-widest text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> Markets open</span>
              <span className="hidden sm:inline-flex items-center gap-1.5"><Clock className="h-3 w-3" /> {time.toUTCString().slice(17, 25)} UTC</span>
            </div>
          </div>

          {/* Balance hero */}
          <BalanceCard />

          {/* Stat row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile
              label="Today's P/L"
              value={fmt((profile?.investment_returns ?? 0) * 0.15)}
              delta={2.4}
              accent="emerald"
              icon={<TrendingUp className="h-4 w-4" />}
              hint="vs. yesterday"
            />
            <StatTile
              label="Active investments"
              value={fmt(profile?.investment_returns ?? 0)}
              accent="gold"
              icon={<Activity className="h-4 w-4" />}
              hint="across all plans"
            />
            <StatTile
              label="Available to withdraw"
              value={fmt(profile?.balance ?? 0)}
              accent="neutral"
              icon={<Banknote className="h-4 w-4" />}
              hint="PIN protected"
            />
            <StatTile
              label="Yield rate"
              value="15.00%"
              delta={0}
              accent="emerald"
              hint="daily · current plan"
            />
          </div>

          {/* Quick actions */}
          <QuickActions />

          {/* Live terminal */}
          <TradingChart />
        </div>
      </PullToRefresh>
    </DashboardLayout>
  );
}
