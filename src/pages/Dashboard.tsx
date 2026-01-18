import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BalanceCard } from "@/components/dashboard/BalanceCard";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { TradingChart } from "@/components/dashboard/TradingChart";
import { PullToRefresh } from "@/components/layout/PullToRefresh";
import { useAuth } from "@/contexts/AuthContext";
import { VideoBackground } from "@/components/layout/VideoBackground";
import { useCallback } from "react";

export default function Dashboard() {
  const { profile, refreshProfile } = useAuth();

  const handleRefresh = useCallback(async () => {
    await refreshProfile();
    // Small delay to show the refresh animation
    await new Promise(resolve => setTimeout(resolve, 500));
  }, [refreshProfile]);

  return (
    <DashboardLayout>
      <VideoBackground />
      <PullToRefresh onRefresh={handleRefresh}>
        <div className="space-y-6 relative z-10">
          <div>
            <h1 className="text-2xl md:text-3xl font-display font-black text-foreground">
              Welcome back, {profile?.full_name?.split(' ')[0] || 'Investor'}
            </h1>
            <p className="text-muted-foreground mt-1">Here's your investment overview</p>
          </div>
          <BalanceCard />
          <QuickActions />
          <TradingChart />
        </div>
      </PullToRefresh>
    </DashboardLayout>
  );
}