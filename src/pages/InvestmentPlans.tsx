import { TransactionDetailModal } from "@/components/transactions/TransactionDetailModal";
import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { TrendingUp, Clock, DollarSign, Percent } from "lucide-react";
import { VideoBackground } from "@/components/layout/VideoBackground";

interface Plan {
  id: string;
  name: string;
  description: string | null;
  min_amount: number;
  max_amount: number | null;
  daily_return_rate: number;
  duration_days: number;
  image_url: string | null;
}

export default function InvestmentPlans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [investAmount, setInvestAmount] = useState("");
  const [isInvesting, setIsInvesting] = useState(false);
  const [compoundPreview, setCompoundPreview] = useState(false);
  const { user, profile, refreshProfile } = useAuth();
  const [receiptTx, setReceiptTx] = useState<any>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    const { data, error } = await supabase
      .from('investment_plans')
      .select('*')
      .eq('is_active', true)
      .order('min_amount', { ascending: true });

    if (!error && data) {
      setPlans(data);
    }
    setLoading(false);
  };

  const handleInvest = async () => {
    if (!user || !selectedPlan || !investAmount) return;

    const amount = parseFloat(investAmount);
    if (amount < selectedPlan.min_amount) {
      toast({ title: "Error", description: `Minimum investment is $${selectedPlan.min_amount}`, variant: "destructive" });
      return;
    }

    if (selectedPlan.max_amount && amount > selectedPlan.max_amount) {
      toast({ title: "Error", description: `Maximum investment is $${selectedPlan.max_amount}`, variant: "destructive" });
      return;
    }

    if (amount > (profile?.balance || 0)) {
      toast({ title: "Insufficient Balance", description: "You don't have enough funds", variant: "destructive" });
      return;
    }

    setIsInvesting(true);
    try {
      // Atomic investment via server-side RPC (validates balance, deducts, creates investment + transaction)
      const { error: invError } = await (supabase.rpc as any)('create_investment', {
        p_plan_id: selectedPlan.id,
        p_amount: amount,
      });

      if (invError) throw invError;

      // Log activity
      await supabase.from('activity_logs').insert({
        user_id: user.id,
        action_type: 'investment',
        description: `Invested $${amount} in ${selectedPlan.name} plan`
      });

      const { data: invTx } = await supabase.from('transactions').select('*')
        .eq('user_id', user.id).eq('type', 'investment')
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (invTx) setReceiptTx({ ...invTx, admin_note: invTx.admin_note ?? `${selectedPlan.name} · ${selectedPlan.daily_return_rate}% daily · ${selectedPlan.duration_days} days` });

      await refreshProfile();

      toast({ title: "Investment Successful!", description: `You've invested $${amount} in ${selectedPlan.name}` });
      setSelectedPlan(null);
      setInvestAmount("");
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsInvesting(false);
    }
  };

  const planImages = [
    "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=400",
    "https://images.unsplash.com/photo-1642790106117-e829e14a795f?w=400",
    "https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=400",
    "https://images.unsplash.com/photo-1621761191319-c6fb62004040?w=400",
    "https://images.unsplash.com/photo-1518546305927-5a555bb7020d?w=400",
    "https://images.unsplash.com/photo-1622630998477-20aa696ecb05?w=400",
    "https://images.unsplash.com/photo-1605792657660-596af9009e82?w=400",
    "https://images.unsplash.com/photo-1629877521896-6c8e8c7f2c4c?w=400",
    "https://images.unsplash.com/photo-1516245834210-c4c142787335?w=400",
    "https://images.unsplash.com/photo-1634704784915-aacf363b021f?w=400",
    "https://images.unsplash.com/photo-1640340434855-6084b1f4901c?w=400",
    "https://images.unsplash.com/photo-1624996379697-f01d168b1a52?w=400",
    "https://images.unsplash.com/photo-1638913662295-9630f4f30cc3?w=400",
    "https://images.unsplash.com/photo-1609554496796-c345a5335ceb?w=400",
    "https://images.unsplash.com/photo-1621416894569-0f39ed31d247?w=400",
    "https://images.unsplash.com/photo-1642104704074-907c0698b98d?w=400",
    "https://images.unsplash.com/photo-1639322537228-f710d846310a?w=400",
    "https://images.unsplash.com/photo-1640833906651-6bd1af7aeea3?w=400",
  ];

  return (
    <DashboardLayout>
      <VideoBackground />
      <div className="space-y-6 relative z-10">
        <div className="prestige-card p-6">
          <span className="eyebrow">Portfolio · Yield strategies</span>
          <h1 className="text-2xl md:text-3xl font-display font-black text-foreground mt-2">
            <span className="prestige-text">Investment Plans</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Allocate capital across managed strategies with daily compounded returns.
          </p>
        </div>


        {/* Balance Display */}
        <Card className="glass-card">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Available Balance</p>
                <p className="text-2xl font-bold gold-text">${profile?.balance?.toLocaleString() || 0}</p>
              </div>
              <Badge className="bg-primary/20 text-primary border-primary/30">
                15% Daily Returns
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Plans Grid */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan, index) => (
              <Card key={plan.id} className="glass-card overflow-hidden card-hover">
                <div className="h-40 overflow-hidden">
                  <img
                    src={plan.image_url || planImages[index % planImages.length]}
                    alt={plan.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <CardHeader className="pb-2">
                  <CardTitle className="text-foreground flex items-center justify-between">
                    <span>{plan.name}</span>
                    <Badge className="bg-primary/20 text-primary border-primary/30">
                      {plan.daily_return_rate}% Daily
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {plan.description && (
                    <p className="text-sm text-muted-foreground">{plan.description}</p>
                  )}
                  
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-primary" />
                      <div>
                        <p className="text-muted-foreground">Min Investment</p>
                        <p className="font-medium text-foreground">${plan.min_amount.toLocaleString()}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-primary" />
                      <div>
                        <p className="text-muted-foreground">Duration</p>
                        <p className="font-medium text-foreground">{plan.duration_days} Days</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Potential Return</span>
                      <span className="font-bold text-primary">
                        {(plan.daily_return_rate * plan.duration_days).toFixed(0)}%
                      </span>
                    </div>
                  </div>

                  <Button 
                    className="w-full"
                    onClick={() => setSelectedPlan(plan)}
                    disabled={(profile?.balance || 0) < plan.min_amount}
                  >
                    <TrendingUp className="h-4 w-4 mr-2" />
                    Invest Now
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Investment Modal */}
        <Dialog open={!!selectedPlan} onOpenChange={() => setSelectedPlan(null)}>
          <DialogContent className="sm:max-w-md bg-card border-border">
            <DialogHeader>
              <DialogTitle className="text-foreground">Invest in {selectedPlan?.name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="p-4 rounded-lg bg-secondary border border-border">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Daily Return</p>
                    <p className="font-bold text-primary">{selectedPlan?.daily_return_rate}%</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Duration</p>
                    <p className="font-bold text-foreground">{selectedPlan?.duration_days} Days</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Min Amount</p>
                    <p className="font-bold text-foreground">${selectedPlan?.min_amount.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Your Balance</p>
                    <p className="font-bold gold-text">${profile?.balance?.toLocaleString() || 0}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="invest-amount">Investment Amount (USDT)</Label>
                <Input
                  id="invest-amount"
                  type="number"
                  placeholder={`Min: $${selectedPlan?.min_amount}`}
                  value={investAmount}
                  onChange={(e) => setInvestAmount(e.target.value)}
                  className="bg-input border-border"
                />
              </div>

              {investAmount && selectedPlan && (() => {
                const amt = parseFloat(investAmount);
                const rate = selectedPlan.daily_return_rate / 100;
                const days = selectedPlan.duration_days;
                const simpleTotal = amt * (1 + rate * days);
                const compoundTotal = amt * Math.pow(1 + rate, days);
                const active = compoundPreview ? compoundTotal : simpleTotal;
                const profit = active - amt;
                return (
                  <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground uppercase tracking-widest">Projection mode</span>
                      <div className="flex items-center gap-2 text-xs">
                        <button type="button" onClick={() => setCompoundPreview(false)}
                          className={`px-2 py-1 rounded ${!compoundPreview ? 'bg-accent text-accent-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'}`}>Simple</button>
                        <button type="button" onClick={() => setCompoundPreview(true)}
                          className={`px-2 py-1 rounded ${compoundPreview ? 'bg-accent text-accent-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'}`}>Compound</button>
                      </div>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">
                        {compoundPreview ? "If daily returns were reinvested" : "Actual daily flat credit"}
                      </p>
                      <p className="text-xl font-bold gold-text num">${active.toFixed(2)}</p>
                      <p className="text-xs text-muted-foreground mt-1 num">+${profit.toFixed(2)} profit</p>
                    </div>
                    {compoundPreview && (
                      <p className="text-[10px] text-accent/80 leading-relaxed">
                        Illustrative only — daily returns credit at a flat {selectedPlan.daily_return_rate}%. Enable auto-reinvest after maturity to compound principal.
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSelectedPlan(null)}>Cancel</Button>
              <Button onClick={handleInvest} disabled={isInvesting || !investAmount}>
                {isInvesting ? "Processing..." : "Confirm Investment"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      <TransactionDetailModal transaction={receiptTx} open={!!receiptTx} onOpenChange={(o) => !o && setReceiptTx(null)} />
    </DashboardLayout>
  );
}
