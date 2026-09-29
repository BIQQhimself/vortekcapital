import { TransactionDetailModal } from "@/components/transactions/TransactionDetailModal";
import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Wallet, AlertTriangle, Lock, Settings } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { VideoBackground } from "@/components/layout/VideoBackground";
import { Web3WithdrawConnect } from "@/components/withdrawal/Web3WithdrawConnect";
import { Separator } from "@/components/ui/separator";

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
  const [receiptTx, setReceiptTx] = useState<any>(null);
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
    const { data } = await (supabase.rpc as any)('has_withdrawal_pin');
    setHasWithdrawalPassword(!!data);
  };

  const verifyWithdrawalPassword = async (): Promise<boolean> => {
    if (!user) return false;
    const { data } = await (supabase.rpc as any)('verify_withdrawal_pin', { pin: withdrawalPassword });
    return !!data;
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
        description: "Please contact support to have your withdrawal PIN set up", 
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
      
      // Calculate deltas for atomic update
      let balanceDelta = 0;
      let returnsDelta = 0;

      if (balanceSource === "returns_only") {
        returnsDelta = -withdrawAmount;
      } else if (balanceSource === "balance_only") {
        balanceDelta = -withdrawAmount;
      } else if (balanceSource === "returns_first") {
        if (withdrawAmount <= investmentReturns) {
          returnsDelta = -withdrawAmount;
        } else {
          returnsDelta = -investmentReturns;
          balanceDelta = -(withdrawAmount - investmentReturns);
        }
      } else if (balanceSource === "balance_first") {
        if (withdrawAmount <= mainBalance) {
          balanceDelta = -withdrawAmount;
        } else {
          balanceDelta = -mainBalance;
          returnsDelta = -(withdrawAmount - mainBalance);
        }
      }

      // Atomic balance update
      const { error: updateError } = await (supabase.rpc as any)('update_balance', {
        p_user_id: user!.id,
        p_balance_delta: balanceDelta,
        p_returns_delta: returnsDelta
      });

      if (updateError) throw updateError;

      // Create withdrawal transaction
      const { data: txRow, error: txError } = await supabase
        .from('transactions')
        .insert({
          user_id: user!.id,
          type: 'withdrawal',
          amount: withdrawAmount,
          network,
          wallet_address: walletAddress,
          status: 'pending'
        })
        .select()
        .single();

      if (txError) throw txError;
      setReceiptTx(txRow);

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
        <div className="prestige-card p-6">
          <span className="eyebrow">Settlements · PIN protected</span>
          <h1 className="text-2xl md:text-3xl font-display font-black text-foreground mt-2">
            <span className="prestige-text">Withdraw Funds</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Move earnings off-platform. Confirm with your 4-digit security PIN.
          </p>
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
                    <div className="flex items-start gap-3">
                      <Lock className="h-6 w-6 text-destructive shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm text-destructive font-bold">Balance Frozen</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          <span className="font-medium text-foreground">Reason: </span>
                          {(profile as any)?.balance_lock_reason || "Your balance has been frozen by the system."}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Please open the in-app chat to speak with support for assistance.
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
                          Please contact support to have your withdrawal PIN set up before withdrawing.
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
                  <Web3WithdrawConnect 
                    onAddressConnected={(addr) => setWalletAddress(addr)}
                    onNetworkDetected={(net) => setNetwork(net)}
                  />
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <Separator className="w-full" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-card px-2 text-muted-foreground">Or enter manually</span>
                    </div>
                  </div>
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
                Please enter your 4-digit withdrawal PIN to confirm this transaction.
              </p>
              <div className="space-y-2 flex flex-col items-center">
                <Label>Withdrawal PIN</Label>
                <InputOTP maxLength={4} value={withdrawalPassword} onChange={setWithdrawalPassword} pattern="[0-9]*" inputMode="numeric">
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                    <InputOTPSlot index={3} />
                  </InputOTPGroup>
                </InputOTP>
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
      <TransactionDetailModal transaction={receiptTx} open={!!receiptTx} onOpenChange={(o) => !o && setReceiptTx(null)} />
    </DashboardLayout>
  );
}
