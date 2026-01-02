import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { User, Lock, Shield, Save } from "lucide-react";

export default function Settings() {
  const { user, profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  
  // Withdrawal password state
  const [withdrawalPassword, setWithdrawalPassword] = useState("");
  const [confirmWithdrawalPassword, setConfirmWithdrawalPassword] = useState("");
  const [hasWithdrawalPassword, setHasWithdrawalPassword] = useState(false);
  const [isSettingPassword, setIsSettingPassword] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setPhone(profile.phone || "");
      // Check if user has withdrawal password set
      checkWithdrawalPassword();
    }
  }, [profile]);

  const checkWithdrawalPassword = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('profiles')
      .select('withdrawal_password')
      .eq('id', user.id)
      .single();
    
    setHasWithdrawalPassword(!!data?.withdrawal_password);
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    setIsUpdating(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName,
          phone: phone
        })
        .eq('id', user.id);

      if (error) throw error;
      
      await refreshProfile();
      toast({ title: "Profile Updated", description: "Your information has been saved successfully." });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSetWithdrawalPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    if (withdrawalPassword.length < 6) {
      toast({ title: "Error", description: "Withdrawal password must be at least 6 characters", variant: "destructive" });
      return;
    }
    
    if (withdrawalPassword !== confirmWithdrawalPassword) {
      toast({ title: "Error", description: "Passwords do not match", variant: "destructive" });
      return;
    }

    setIsSettingPassword(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ withdrawal_password: withdrawalPassword })
        .eq('id', user.id);

      if (error) throw error;
      
      setHasWithdrawalPassword(true);
      setWithdrawalPassword("");
      setConfirmWithdrawalPassword("");
      toast({ title: "Success", description: "Withdrawal password has been set successfully." });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsSettingPassword(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-black text-foreground">Account Settings</h1>
          <p className="text-muted-foreground mt-1">Manage your account information and security</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Profile Information */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="text-foreground flex items-center gap-2">
                <User className="h-5 w-5 text-primary" />
                Profile Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={profile?.email || ""}
                    disabled
                    className="bg-muted border-border"
                  />
                  <p className="text-xs text-muted-foreground">Email cannot be changed</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="bg-input border-border"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Enter your phone number"
                    className="bg-input border-border"
                  />
                </div>

                <Button type="submit" className="w-full" disabled={isUpdating}>
                  <Save className="h-4 w-4 mr-2" />
                  {isUpdating ? "Saving..." : "Save Changes"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Withdrawal Password */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="text-foreground flex items-center gap-2">
                <Shield className="h-5 w-5 text-primary" />
                Withdrawal Security
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSetWithdrawalPassword} className="space-y-4">
                {hasWithdrawalPassword && (
                  <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/20">
                    <div className="flex items-center gap-2">
                      <Lock className="h-5 w-5 text-green-500" />
                      <p className="text-sm text-green-500 font-medium">Withdrawal password is set</p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      You can update it below if needed.
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="withdrawalPassword">
                    {hasWithdrawalPassword ? "New Withdrawal Password" : "Set Withdrawal Password"}
                  </Label>
                  <Input
                    id="withdrawalPassword"
                    type="password"
                    value={withdrawalPassword}
                    onChange={(e) => setWithdrawalPassword(e.target.value)}
                    placeholder="Enter withdrawal password"
                    className="bg-input border-border"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmWithdrawalPassword">Confirm Password</Label>
                  <Input
                    id="confirmWithdrawalPassword"
                    type="password"
                    value={confirmWithdrawalPassword}
                    onChange={(e) => setConfirmWithdrawalPassword(e.target.value)}
                    placeholder="Confirm withdrawal password"
                    className="bg-input border-border"
                  />
                </div>

                <div className="p-4 rounded-lg bg-secondary border border-border">
                  <p className="text-sm text-muted-foreground">
                    <strong className="text-foreground">Important:</strong> This password is required for all withdrawal requests. 
                    Keep it secure and different from your login password.
                  </p>
                </div>

                <Button 
                  type="submit" 
                  className="w-full" 
                  disabled={isSettingPassword || !withdrawalPassword || !confirmWithdrawalPassword}
                >
                  <Lock className="h-4 w-4 mr-2" />
                  {isSettingPassword ? "Setting..." : hasWithdrawalPassword ? "Update Password" : "Set Password"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Account Info */}
          <Card className="glass-card lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-foreground">Account Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="p-4 rounded-lg bg-secondary">
                  <p className="text-sm text-muted-foreground">Member Since</p>
                  <p className="text-lg font-medium text-foreground">
                    {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : "-"}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-secondary">
                  <p className="text-sm text-muted-foreground">Referral Code</p>
                  <p className="text-lg font-mono font-medium text-primary">{profile?.referral_code || "-"}</p>
                </div>
                <div className="p-4 rounded-lg bg-secondary">
                  <p className="text-sm text-muted-foreground">Bonus Code</p>
                  <p className="text-lg font-mono font-medium text-primary">{profile?.bonus_code || "-"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
