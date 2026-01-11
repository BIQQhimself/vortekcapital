import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BalanceCard } from "@/components/dashboard/BalanceCard";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { CryptoPrices } from "@/components/dashboard/CryptoPrices";
import { useAuth } from "@/contexts/AuthContext";
import { VideoBackground } from "@/components/layout/VideoBackground";

export default function Dashboard() {
  const { profile } = useAuth();

  return (
    <DashboardLayout>
      <VideoBackground />
      <div className="space-y-6 relative z-10">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-black text-foreground">
            Welcome back, {profile?.full_name?.split(' ')[0] || 'Investor'}
          </h1>
          <p className="text-muted-foreground mt-1">Here's your investment overview</p>
        </div>
        <BalanceCard />
        <QuickActions />
        <CryptoPrices />
      </div>
    </DashboardLayout>
  );
}