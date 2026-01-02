import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Users, Copy, Gift, DollarSign, TrendingUp } from "lucide-react";
import { format } from "date-fns";

interface ReferralDeposit {
  id: string;
  deposit_amount: number;
  deposit_number: number;
  commission_rate: number;
  commission_amount: number;
  created_at: string;
  referred_id: string;
}

interface ReferredUser {
  id: string;
  full_name: string | null;
  email: string;
  created_at: string;
}

export default function Referrals() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const [referrals, setReferrals] = useState<ReferredUser[]>([]);
  const [referralDeposits, setReferralDeposits] = useState<ReferralDeposit[]>([]);
  const [totalEarnings, setTotalEarnings] = useState(0);
  const [loading, setLoading] = useState(true);

  const referralLink = profile?.referral_code 
    ? `${window.location.origin}/auth?ref=${profile.referral_code}` 
    : "";

  useEffect(() => {
    if (user) {
      fetchReferralData();
    }
  }, [user]);

  const fetchReferralData = async () => {
    if (!user) return;

    try {
      // Fetch referred users
      const { data: referredUsers } = await supabase
        .from('profiles')
        .select('id, full_name, email, created_at')
        .eq('referred_by', user.id)
        .order('created_at', { ascending: false });

      if (referredUsers) {
        setReferrals(referredUsers);
      }

      // Fetch referral deposits/commissions
      const { data: deposits } = await supabase
        .from('referral_deposits')
        .select('*')
        .eq('referrer_id', user.id)
        .order('created_at', { ascending: false });

      if (deposits) {
        setReferralDeposits(deposits);
        const total = deposits.reduce((sum, d) => sum + d.commission_amount, 0);
        setTotalEarnings(total);
      }

      // Also count referral bonus transactions
      const { data: bonuses } = await supabase
        .from('transactions')
        .select('amount')
        .eq('user_id', user.id)
        .eq('type', 'referral_bonus')
        .eq('status', 'approved');

      if (bonuses) {
        const bonusTotal = bonuses.reduce((sum, b) => sum + b.amount, 0);
        setTotalEarnings(prev => prev + bonusTotal);
      }
    } catch (error) {
      console.error('Error fetching referral data:', error);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied!", description: `${label} copied to clipboard` });
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-black text-foreground">Referral Program</h1>
          <p className="text-muted-foreground mt-1">Invite friends and earn rewards</p>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="glass-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-lg bg-primary/20">
                  <Users className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Referrals</p>
                  <p className="text-2xl font-bold text-foreground">{referrals.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-lg bg-green-500/20">
                  <DollarSign className="h-6 w-6 text-green-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Earnings</p>
                  <p className="text-2xl font-bold gold-text">${totalEarnings.toLocaleString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-lg bg-blue-500/20">
                  <Gift className="h-6 w-6 text-blue-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Signup Bonus</p>
                  <p className="text-2xl font-bold text-foreground">$9/referral</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Referral Link Card */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-foreground">Your Referral Link</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input 
                value={referralLink} 
                readOnly 
                className="bg-input border-border font-mono text-sm"
              />
              <Button onClick={() => copyToClipboard(referralLink, "Referral link")}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex gap-4">
              <div className="flex-1 p-4 rounded-lg bg-secondary">
                <p className="text-xs text-muted-foreground">Referral Code</p>
                <div className="flex items-center justify-between mt-1">
                  <p className="font-mono font-bold text-primary">{profile?.referral_code}</p>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    onClick={() => copyToClipboard(profile?.referral_code || "", "Referral code")}
                  >
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
              </div>
              <div className="flex-1 p-4 rounded-lg bg-secondary">
                <p className="text-xs text-muted-foreground">Bonus Code</p>
                <div className="flex items-center justify-between mt-1">
                  <p className="font-mono font-bold text-primary">{profile?.bonus_code}</p>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    onClick={() => copyToClipboard(profile?.bonus_code || "", "Bonus code")}
                  >
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Commission Structure */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-foreground flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Commission Structure
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-4">
              <div className="p-4 rounded-lg bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20">
                <p className="text-sm text-muted-foreground">Signup Bonus</p>
                <p className="text-2xl font-bold text-primary">$9</p>
                <p className="text-xs text-muted-foreground mt-1">Per new referral</p>
              </div>
              <div className="p-4 rounded-lg bg-secondary">
                <p className="text-sm text-muted-foreground">1st Deposit</p>
                <p className="text-2xl font-bold text-foreground">9%</p>
                <p className="text-xs text-muted-foreground mt-1">Commission</p>
              </div>
              <div className="p-4 rounded-lg bg-secondary">
                <p className="text-sm text-muted-foreground">2nd Deposit</p>
                <p className="text-2xl font-bold text-foreground">4%</p>
                <p className="text-xs text-muted-foreground mt-1">Commission</p>
              </div>
              <div className="p-4 rounded-lg bg-secondary">
                <p className="text-sm text-muted-foreground">3rd Deposit</p>
                <p className="text-2xl font-bold text-foreground">4%</p>
                <p className="text-xs text-muted-foreground mt-1">Commission</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Referred Users */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-foreground">Your Referrals</CardTitle>
          </CardHeader>
          <CardContent>
            {referrals.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No referrals yet</p>
                <p className="text-sm text-muted-foreground mt-1">Share your referral link to start earning!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {referrals.map((referral) => (
                  <div key={referral.id} className="flex items-center justify-between p-4 rounded-lg bg-secondary">
                    <div>
                      <p className="font-medium text-foreground">{referral.full_name || "User"}</p>
                      <p className="text-sm text-muted-foreground">{referral.email}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant="secondary">Active</Badge>
                      <p className="text-xs text-muted-foreground mt-1">
                        Joined {format(new Date(referral.created_at), 'MMM dd, yyyy')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Commission History */}
        {referralDeposits.length > 0 && (
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="text-foreground">Commission History</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {referralDeposits.map((deposit) => (
                  <div key={deposit.id} className="flex items-center justify-between p-4 rounded-lg bg-secondary">
                    <div>
                      <p className="font-medium text-foreground">
                        Deposit #{deposit.deposit_number} Commission
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {deposit.commission_rate}% of ${deposit.deposit_amount.toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-green-400">+${deposit.commission_amount.toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(deposit.created_at), 'MMM dd, yyyy')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
