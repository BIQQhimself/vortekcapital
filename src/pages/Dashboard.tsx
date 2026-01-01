import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BalanceCard } from "@/components/dashboard/BalanceCard";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { CryptoPrices } from "@/components/dashboard/CryptoPrices";
import { FakeTransactionNotifications } from "@/components/dashboard/FakeTransactionNotifications";
import { ContactSupportButton } from "@/components/layout/ContactSupportButton";
import { useAuth } from "@/contexts/AuthContext";

export default function Dashboard() {
  const { profile } = useAuth();

  return (
    <DashboardLayout>
      <div className="space-y-6">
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
      <FakeTransactionNotifications />
      <ContactSupportButton />
    </DashboardLayout>
  );
}
