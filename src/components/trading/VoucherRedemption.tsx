import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Gift, Loader2, CheckCircle, XCircle } from 'lucide-react';

export function VoucherRedemption() {
  const { profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string; amount?: number } | null>(null);

  const redeemVoucher = async () => {
    if (!profile || !code.trim()) return;
    
    setLoading(true);
    setResult(null);
    
    try {
      const cleanCode = code.trim().toUpperCase();
      
      // Check if voucher exists and is not redeemed
      const { data: voucher, error: fetchError } = await supabase
        .from('trading_vouchers')
        .select('*')
        .eq('code', cleanCode)
        .single();

      if (fetchError || !voucher) {
        setResult({ success: false, message: 'Invalid voucher code. Please check and try again.' });
        setLoading(false);
        return;
      }

      if (voucher.is_redeemed) {
        setResult({ success: false, message: 'This voucher has already been redeemed.' });
        setLoading(false);
        return;
      }

      if (voucher.expires_at && new Date(voucher.expires_at) < new Date()) {
        setResult({ success: false, message: 'This voucher has expired.' });
        setLoading(false);
        return;
      }

      // Redeem the voucher
      const { error: updateError } = await supabase
        .from('trading_vouchers')
        .update({
          is_redeemed: true,
          redeemed_by: profile.id,
          redeemed_at: new Date().toISOString()
        })
        .eq('id', voucher.id)
        .eq('is_redeemed', false); // Extra safety check

      if (updateError) {
        setResult({ success: false, message: 'Failed to redeem voucher. Please try again.' });
        setLoading(false);
        return;
      }

      // Add amount to user balance
      const newBalance = (profile.balance || 0) + Number(voucher.amount);
      await supabase.from('profiles').update({ balance: newBalance }).eq('id', profile.id);

      // Record transaction
      await supabase.from('transactions').insert({
        user_id: profile.id,
        type: 'deposit' as any,
        amount: Number(voucher.amount),
        status: 'approved',
        admin_note: `Trading voucher redemption: ${cleanCode}`
      });

      setResult({ 
        success: true, 
        message: `Successfully redeemed! $${Number(voucher.amount).toLocaleString()} has been added to your balance.`,
        amount: Number(voucher.amount)
      });
      
      refreshProfile();
      setCode('');
      
      toast({
        title: '🎉 Voucher Redeemed!',
        description: `$${Number(voucher.amount).toLocaleString()} has been added to your trading balance.`
      });

    } catch (error) {
      console.error('Voucher redemption error:', error);
      setResult({ success: false, message: 'An error occurred. Please try again.' });
    }
    
    setLoading(false);
  };

  const handleClose = () => {
    setOpen(false);
    setCode('');
    setResult(null);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => isOpen ? setOpen(true) : handleClose()}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2 bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border-yellow-500/50 hover:border-yellow-500">
          <Gift className="h-4 w-4 text-yellow-500" />
          <span className="hidden sm:inline">Redeem Voucher</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-yellow-500" />
            Redeem Trading Voucher
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Enter your voucher code below to add funds to your trading balance.
          </p>
          
          <div className="space-y-2">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="XXXX-XXXX-XXXX"
              className="font-mono text-center text-lg tracking-widest select-all"
              maxLength={14}
              disabled={loading}
              onFocus={(e) => e.target.select()}
            />
          </div>

          {result && (
            <div className={`p-4 rounded-lg flex items-start gap-3 ${
              result.success 
                ? 'bg-success/10 border border-success/30' 
                : 'bg-destructive/10 border border-destructive/30'
            }`}>
              {result.success ? (
                <CheckCircle className="h-5 w-5 text-success mt-0.5" />
              ) : (
                <XCircle className="h-5 w-5 text-destructive mt-0.5" />
              )}
              <div>
                <p className={`text-sm font-medium ${result.success ? 'text-success' : 'text-destructive'}`}>
                  {result.success ? 'Success!' : 'Error'}
                </p>
                <p className="text-sm text-muted-foreground">{result.message}</p>
              </div>
            </div>
          )}

          <Button 
            onClick={redeemVoucher} 
            className="w-full gap-2"
            disabled={loading || !code.trim() || code.length < 10}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Redeeming...
              </>
            ) : (
              <>
                <Gift className="h-4 w-4" />
                Redeem Voucher
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
