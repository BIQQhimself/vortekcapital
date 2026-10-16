import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BalanceCard } from "@/components/dashboard/BalanceCard";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { RewardsPanel } from "@/components/rewards/RewardsPanel";
import { TradingChart } from "@/components/dashboard/TradingChart";
import { StatTile } from "@/components/dashboard/StatTile";
import { UserAvatarBlock } from "@/components/dashboard/UserAvatar";
import { DownloadAppBanner } from "@/components/dashboard/DownloadAppBanner";
import { PullToRefresh } from "@/components/layout/PullToRefresh";
import { useAuth } from "@/contexts/AuthContext";
import { VideoBackground } from "@/components/layout/VideoBackground";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { TrendingUp, Activity, Banknote, Clock, Lock, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Dashboard() {
  const { profile, refreshProfile } = useAuth();
  const [time, setTime] = useState(new Date());
  const navigate = useNavigate();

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

  const isLocked = (profile as any)?.balance_locked;
  const lockReason = (profile as any)?.balance_lock_reason;

  return (
    <DashboardLayout>
      <VideoBackground />
      <PullToRefresh onRefresh={handleRefresh}>
        <div className="space-y-6 relative z-10">
          {/* Terminal header with avatar */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <UserAvatarBlock />
              <div className="hidden sm:block">
                <span className="eyebrow">Account · Live</span>
                <h1 className="text-xl md:text-2xl font-display font-bold text-foreground mt-1">
                  Welcome back, <span className="prestige-text">{profile?.full_name?.split(" ")[0] || "Investor"}</span>
                </h1>
                <p className="text-muted-foreground text-xs mt-1">Portfolio overview — updated in real time.</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[11px] uppercase tracking-widest text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> Markets open</span>
              <span className="hidden sm:inline-flex items-center gap-1.5"><Clock className="h-3 w-3" /> {time.toUTCString().slice(17, 25)} UTC</span>
            </div>
          </div>

          {/* Locked account banner */}
          {isLocked && (
            <div className="prestige-card border-destructive/50 p-5 relative overflow-hidden">
              <div className="absolute inset-0 bg-destructive/10 pointer-events-none" />
              <div className="relative flex flex-col md:flex-row md:items-center gap-4">
                <div className="flex items-start gap-3 flex-1">
                  <div className="h-12 w-12 rounded-xl bg-destructive/20 flex items-center justify-center shrink-0">
                    <Lock className="h-6 w-6 text-destructive" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-destructive">Your account balance is frozen</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      <span className="font-medium text-foreground">Reason: </span>
                      {lockReason || "Your balance has been temporarily restricted by the system."}
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                      Contact our support team through the in-app chat for assistance and resolution.
                    </p>
                  </div>
                </div>
                <Button onClick={() => navigate("/chat")} className="gap-2 shrink-0">
                  <MessageCircle className="h-4 w-4" /> Chat with support
                </Button>
              </div>
            </div>
          )}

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

          {/* VIP, streaks & quests */}
          <RewardsPanel />

          {/* Download app banner */}
          <DownloadAppBanner />

          {/* Live terminal */}
          <TradingChart />
        </div>
      </PullToRefresh>
    </DashboardLayout>
  );
}

