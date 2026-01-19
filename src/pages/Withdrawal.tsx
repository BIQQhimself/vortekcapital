import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Wallet, AlertTriangle, Lock, Settings } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { VideoBackground } from "@/components/layout/VideoBackground";

const networks = [
  { value: "bep20", label: "BNB Smart Chain (BEP20)" },
  { value: "erc20", label: "Ethereum (ERC20)" },
  { value: "trc20", label: "Tron (TRC20)" },
];

const balanceSources = [
  { value: "returns_first", label: "Investment Returns First" },
  { value: "balance_first", label: "Main Balance First" },
  { value: "returns_only", label: "Investment Returns Only" },
  { value: "balance_only", label: "Main Balance Only" },
];

export default function Withdrawal() {
  const [amount, setAmount] = useState("");
  const [network, setNetwork] = useState("");
  const [walletAddress, setWalletAddress] = useState("");
  const [balanceSource, setBalanceSource] = useState("returns_first");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [withdrawalPassword, setWithdrawalPassword] = useState("");
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [hasWithdrawalPassword, setHasWithdrawalPassword] = useState<boolean | null>(null);
  const { toast } = useToast();
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const mainBalance = profile?.balance || 0;
  const investmentReturns = profile?.investment_returns || 0;
  const isBalanceLocked = (profile as any)?.balance_locked;
  
  const getAvailableBalance = () => {
    switch (balanceSource) {
      case "returns_only": return investmentReturns;
      case "balance_only": return mainBalance;
      default: return mainBalance + investmentReturns;
    }
  };
  
  const availableBalance = getAvailableBalance();

  useEffect(() => {
    checkWithdrawalPassword();
  }, [user]);

  const checkWithdrawalPassword = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('profiles')
      .select('withdrawal_password')
      .eq('id', user.id)
      .single();
    
    setHasWithdrawalPassword(!!data?.withdrawal_password);
  };

  const verifyWithdrawalPassword = async (): Promise<boolean> => {
    if (!user) return false;
    
    const { data } = await supabase
      .from('profiles')
      .select('withdrawal_password')
      .eq('id', user.id)
      .single();

    return data?.withdrawal_password === withdrawalPassword;
  };

  const initiateWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!user || !amount || !network || !walletAddress) {
      toast({ title: "Error", description: "Please fill all fields", variant: "destructive" });
      return;
    }

    const withdrawAmount = parseFloat(amount);
    if (withdrawAmount > availableBalance) {
      toast({ title: "Insufficient Balance", description: "You don't have enough funds", variant: "destructive" });
      return;
    }

    if (withdrawAmount < 10) {
      toast({ title: "Minimum Withdrawal", description: "Minimum withdrawal amount is $10", variant: "destructive" });
      return;
    }

    // Check if user has withdrawal PIN set
    if (hasWithdrawalPassword === false) {
      toast({ 
        title: "Withdrawal PIN Required", 
        description: "Please set up a withdrawal PIN in Settings first", 
        variant: "destructive" 
      });
      navigate('/settings');
      return;
    }

    // Show password verification modal
    setShowPasswordModal(true);
  };

  const handleSubmitWithPassword = async () => {
    // Verify withdrawal password
    const isValid = await verifyWithdrawalPassword();
    if (!isValid) {
      toast({ title: "Error", description: "Incorrect withdrawal PIN", variant: "destructive" });
      return;
    }

    setShowPasswordModal(false);
    setIsSubmitting(true);

    try {
      const withdrawAmount = parseFloat(amount);
      
      // Deduct from appropriate balance based on user selection
      let newBalance = mainBalance;
      let newReturns = investmentReturns;

      if (balanceSource === "returns_only") {
        newReturns -= withdrawAmount;
      } else if (balanceSource === "balance_only") {
        newBalance -= withdrawAmount;
      } else if (balanceSource === "returns_first") {
        // First deduct from investment returns, then from balance
        if (withdrawAmount <= newReturns) {
          newReturns -= withdrawAmount;
        } else {
          const remainingAmount = withdrawAmount - newReturns;
          newReturns = 0;
          newBalance -= remainingAmount;
        }
      } else if (balanceSource === "balance_first") {
        // First deduct from balance, then from investment returns
        if (withdrawAmount <= newBalance) {
          newBalance -= withdrawAmount;
        } else {
          const remainingAmount = withdrawAmount - newBalance;
          newBalance = 0;
          newReturns -= remainingAmount;
        }
      }

      // Update profile balance immediately
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ 
          balance: newBalance,
          investment_returns: newReturns
        })
        .eq('id', user!.id);

      if (updateError) throw updateError;

      // Create withdrawal transaction
      const { error: txError } = await supabase
        .from('transactions')
        .insert({
          user_id: user!.id,
          type: 'withdrawal',
          amount: withdrawAmount,
          network,
          wallet_address: walletAddress,
          status: 'pending'
        });

      if (txError) throw txError;

      // Add balance change indicator
      await supabase
        .from('balance_changes')
        .insert({
          user_id: user!.id,
          amount: -withdrawAmount,
          change_type: 'withdrawal'
        });

      // Send admin notification
      await supabase.functions.invoke('send-admin-notification', {
        body: {
          type: 'withdrawal',
          data: {
            userEmail: profile?.email || user!.email,
            userName: profile?.full_name || 'User',
            amount: withdrawAmount,
            network,
            walletAddress,
            timestamp: new Date().toLocaleString()
          }
        }
      });

      // Log activity
      await supabase.from('activity_logs').insert({
        user_id: user!.id,
        action_type: 'withdrawal_request',
        description: `Requested withdrawal of $${withdrawAmount} to ${walletAddress.slice(0, 10)}...`
      });

      await refreshProfile();

      toast({ title: "Withdrawal Submitted!", description: "Your withdrawal is pending system verification." });
      setAmount("");
      setNetwork("");
      setWalletAddress("");
      setWithdrawalPassword("");
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <VideoBackground />
      <div className="space-y-6 relative z-10">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-black text-foreground">Withdraw Funds</h1>
          <p className="text-muted-foreground mt-1">Withdraw your earnings to your wallet</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Withdrawal Form */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="text-foreground flex items-center gap-2">
                <Wallet className="h-5 w-5 text-primary" />
                Withdrawal Request
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={initiateWithdrawal} className="space-y-6">
                {/* Balance Locked Warning */}
                {isBalanceLocked && (
                  <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/30">
                    <div className="flex items-center gap-3">
                      <Lock className="h-6 w-6 text-destructive" />
                      <div>
                        <p className="text-sm text-destructive font-bold">Balance Frozen</p>
                        <p className="text-xs text-muted-foreground">
                          Your balance has been frozen by the system. Please contact support for assistance.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Withdrawal PIN Status */}
                {!isBalanceLocked && hasWithdrawalPassword === false && (
                  <div className="p-4 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                    <div className="flex items-center gap-2">
                      <Lock className="h-5 w-5 text-yellow-500" />
                      <div>
                        <p className="text-sm text-yellow-500 font-medium">Withdrawal PIN Required</p>
                        <p className="text-xs text-muted-foreground">
                          Please <button type="button" onClick={() => navigate('/settings')} className="text-primary underline">set up a withdrawal PIN</button> in Settings before withdrawing.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Available Balance */}
                <div className="p-4 rounded-lg bg-secondary border border-border">
                  <p className="text-sm text-muted-foreground">Available Balance</p>
                  <p className="text-2xl font-bold gold-text">${availableBalance.toLocaleString()}</p>
                  <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                    <span>Balance: ${profile?.balance?.toLocaleString() || 0}</span>
                    <span>Returns: ${profile?.investment_returns?.toLocaleString() || 0}</span>
                  </div>
                </div>

                {/* Balance Source Selector */}
                <div className="space-y-2">
                  <Label htmlFor="balanceSource">Withdraw From</Label>
                  <Select value={balanceSource} onValueChange={setBalanceSource}>
                    <SelectTrigger className="bg-input border-border">
                      <SelectValue placeholder="Select source" />
                    </SelectTrigger>
                    <SelectContent>
                      {balanceSources.map((s) => (
                        <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {balanceSource === "returns_first" && "Uses investment returns first, then main balance"}
                    {balanceSource === "balance_first" && "Uses main balance first, then investment returns"}
                    {balanceSource === "returns_only" && "Only withdraws from investment returns"}
                    {balanceSource === "balance_only" && "Only withdraws from main balance"}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="amount">Amount (USDT)</Label>
                  <Input
                    id="amount"
                    type="number"
                    placeholder="Enter amount"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="bg-input border-border"
                    max={availableBalance}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="network">Network</Label>
                  <Select value={network} onValueChange={setNetwork}>
                    <SelectTrigger className="bg-input border-border">
                      <SelectValue placeholder="Select network" />
                    </SelectTrigger>
                    <SelectContent>
                      {networks.map((n) => (
                        <SelectItem key={n.value} value={n.value}>{n.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="wallet">Your Wallet Address</Label>
                  <Input
                    id="wallet"
                    type="text"
                    placeholder="Enter your wallet address"
                    value={walletAddress}
                    onChange={(e) => setWalletAddress(e.target.value)}
                    className="bg-input border-border font-mono text-sm"
                  />
                </div>

                <Button 
                  type="submit" 
                  className="w-full"
                  disabled={isSubmitting || !amount || !network || !walletAddress || hasWithdrawalPassword === false || isBalanceLocked}
                >
                  <Lock className="h-4 w-4 mr-2" />
                  {isBalanceLocked ? "Balance Frozen" : isSubmitting ? "Processing..." : "Submit Withdrawal"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Information */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="text-foreground">Withdrawal Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4 text-sm text-muted-foreground">
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-primary mt-2" />
                  <p>Minimum withdrawal amount is $10 USDT</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-primary mt-2" />
                  <p>Withdrawals are processed within 24-48 hours</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-primary mt-2" />
                  <p>Make sure your wallet address is correct for the selected network</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-primary mt-2" />
                  <p>Amount is deducted immediately upon submission</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-primary mt-2" />
                  <p>If rejected, funds will be refunded to your balance</p>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm text-destructive font-medium">Important Warning</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Double-check your wallet address before submitting. Funds sent to the wrong address cannot be recovered.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Withdrawal PIN Modal */}
        <Dialog open={showPasswordModal} onOpenChange={setShowPasswordModal}>
          <DialogContent className="bg-card border-border">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-primary" />
                Enter Withdrawal PIN
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Please enter your withdrawal PIN to confirm this transaction.
              </p>
              <div className="space-y-2">
                <Label htmlFor="withdrawalPassword">Withdrawal PIN</Label>
                <Input
                  id="withdrawalPassword"
                  type="password"
                  value={withdrawalPassword}
                  onChange={(e) => setWithdrawalPassword(e.target.value)}
                  placeholder="Enter your withdrawal PIN"
                  className="bg-input border-border"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setShowPasswordModal(false); setWithdrawalPassword(""); }}>
                Cancel
              </Button>
              <Button onClick={handleSubmitWithPassword} disabled={!withdrawalPassword}>
                Confirm Withdrawal
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
