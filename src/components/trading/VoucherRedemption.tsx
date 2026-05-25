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
      // Atomic, race-safe redemption via server-side RPC
      const { data, error } = await (supabase.rpc as any)('redeem_voucher', { p_code: cleanCode });

      if (error) {
        setResult({ success: false, message: error.message || 'Failed to redeem voucher.' });
        setLoading(false);
        return;
      }

      const amount = Number(data || 0);
      setResult({
        success: true,
        message: `Successfully redeemed! $${amount.toLocaleString()} has been added to your balance.`,
        amount,
      });

      refreshProfile();
      setCode('');

      toast({
        title: '🎉 Voucher Redeemed!',
        description: `$${amount.toLocaleString()} has been added to your trading balance.`,
      });
    } catch (error: any) {
      console.error('Voucher redemption error:', error);
      setResult({ success: false, message: error?.message || 'An error occurred. Please try again.' });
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
