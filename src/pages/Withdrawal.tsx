import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Wallet, AlertTriangle } from "lucide-react";

const networks = [
  { value: "bep20", label: "BNB Smart Chain (BEP20)" },
  { value: "erc20", label: "Ethereum (ERC20)" },
  { value: "trc20", label: "Tron (TRC20)" },
];

export default function Withdrawal() {
  const [amount, setAmount] = useState("");
  const [network, setNetwork] = useState("");
  const [walletAddress, setWalletAddress] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const { user, profile, refreshProfile } = useAuth();

  const availableBalance = (profile?.balance || 0) + (profile?.investment_returns || 0);

  const handleSubmit = async (e: React.FormEvent) => {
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

    setIsSubmitting(true);
    try {
      // Deduct from appropriate balance
      let newBalance = profile?.balance || 0;
      let newReturns = profile?.investment_returns || 0;

      // First deduct from investment returns, then from balance
      if (withdrawAmount <= newReturns) {
        newReturns -= withdrawAmount;
      } else {
        const remainingAmount = withdrawAmount - newReturns;
        newReturns = 0;
        newBalance -= remainingAmount;
      }

      // Update profile balance immediately
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ 
          balance: newBalance,
          investment_returns: newReturns
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      // Create withdrawal transaction
      const { error: txError } = await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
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
          user_id: user.id,
          amount: -withdrawAmount,
          change_type: 'withdrawal'
        });

      await refreshProfile();

      toast({ title: "Withdrawal Submitted!", description: "Your withdrawal is pending admin approval." });
      setAmount("");
      setNetwork("");
      setWalletAddress("");
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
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
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Available Balance */}
                <div className="p-4 rounded-lg bg-secondary border border-border">
                  <p className="text-sm text-muted-foreground">Available Balance</p>
                  <p className="text-2xl font-bold gold-text">${availableBalance.toLocaleString()}</p>
                  <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                    <span>Balance: ${profile?.balance?.toLocaleString() || 0}</span>
                    <span>Returns: ${profile?.investment_returns?.toLocaleString() || 0}</span>
                  </div>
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
                  disabled={isSubmitting || !amount || !network || !walletAddress}
                >
                  {isSubmitting ? "Processing..." : "Submit Withdrawal"}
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
      </div>
    </DashboardLayout>
  );
}
