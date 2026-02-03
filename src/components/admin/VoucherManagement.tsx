import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Gift, Plus, Copy, Check, Loader2, Trash2, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';

interface Voucher {
  id: string;
  code: string;
  amount: number;
  is_redeemed: boolean;
  redeemed_at: string | null;
  redeemed_by: string | null;
  expires_at: string | null;
  created_at: string;
}

export function VoucherManagement() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [amount, setAmount] = useState('100');
  const [expiresInDays, setExpiresInDays] = useState('30');
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [redeemedUsers, setRedeemedUsers] = useState<Record<string, string>>({});

  const fetchVouchers = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('trading_vouchers')
      .select('*')
      .order('created_at', { ascending: false });

    if (data) {
      setVouchers(data);
      // Fetch redeemed user emails
      const redeemedByIds = data.filter(v => v.redeemed_by).map(v => v.redeemed_by);
      if (redeemedByIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, email, full_name')
          .in('id', redeemedByIds);
        if (profiles) {
          const userMap: Record<string, string> = {};
          profiles.forEach(p => {
            userMap[p.id] = p.full_name || p.email;
          });
          setRedeemedUsers(userMap);
        }
      }
    }
    if (error) console.error('Error fetching vouchers:', error);
    setLoading(false);
  };

  useEffect(() => {
    fetchVouchers();
  }, []);

  const generateVoucherCode = (): string => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let result = '';
    for (let i = 0; i < 12; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
      if (i === 3 || i === 7) result += '-';
    }
    return result;
  };

  const createVoucher = async () => {
    if (!profile || !amount) return;
    
    setCreating(true);
    const code = generateVoucherCode();
    const expiresAt = expiresInDays 
      ? new Date(Date.now() + parseInt(expiresInDays) * 24 * 60 * 60 * 1000).toISOString()
      : null;

    const { error } = await supabase.from('trading_vouchers').insert({
      code,
      amount: parseFloat(amount),
      created_by: profile.id,
      expires_at: expiresAt
    });

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Voucher Created', description: `Code: ${code}` });
      setShowCreateModal(false);
      setAmount('100');
      fetchVouchers();
    }
    setCreating(false);
  };

  const deleteVoucher = async (id: string) => {
    const { error } = await supabase.from('trading_vouchers').delete().eq('id', id);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Voucher Deleted' });
      fetchVouchers();
    }
  };

  const copyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    toast({ title: 'Copied!', description: 'Voucher code copied to clipboard' });
  };

  return (
    <Card className="glass-card">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Gift className="h-5 w-5 text-yellow-500" />
          Trading Vouchers
        </CardTitle>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={fetchVouchers} title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button onClick={() => setShowCreateModal(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Create Voucher
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : vouchers.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Gift className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>No vouchers created yet</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {vouchers.map(voucher => (
              <div
                key={voucher.id}
                className={`p-4 rounded-lg border ${
                  voucher.is_redeemed 
                    ? 'bg-muted/30 border-muted' 
                    : 'bg-yellow-500/5 border-yellow-500/30'
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <code className="font-mono text-sm font-bold">{voucher.code}</code>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-6 w-6"
                        onClick={() => copyCode(voucher.code, voucher.id)}
                      >
                        {copiedId === voucher.id ? (
                          <Check className="h-3 w-3 text-success" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </Button>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Created: {format(new Date(voucher.created_at), 'MMM d, yyyy')}
                      {voucher.expires_at && (
                        <> • Expires: {format(new Date(voucher.expires_at), 'MMM d, yyyy')}</>
                      )}
                    </div>
                    {voucher.is_redeemed && voucher.redeemed_by && (
                      <div className="text-xs text-muted-foreground">
                        Redeemed by: {redeemedUsers[voucher.redeemed_by] || 'Unknown'}
                        {voucher.redeemed_at && (
                          <> on {format(new Date(voucher.redeemed_at), 'MMM d, yyyy')}</>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-bold text-lg">${Number(voucher.amount).toLocaleString()}</div>
                      <Badge variant={voucher.is_redeemed ? 'secondary' : 'default'}>
                        {voucher.is_redeemed ? 'Redeemed' : 'Active'}
                      </Badge>
                    </div>
                    {!voucher.is_redeemed && (
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => deleteVoucher(voucher.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {/* Create Voucher Modal */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-yellow-500" />
              Create Trading Voucher
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Voucher Amount ($)</Label>
              <Input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="100"
                min="1"
              />
            </div>
            <div className="space-y-2">
              <Label>Expires in (days)</Label>
              <Input
                type="number"
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(e.target.value)}
                placeholder="30"
                min="1"
              />
              <p className="text-xs text-muted-foreground">Leave empty for no expiration</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateModal(false)}>Cancel</Button>
            <Button onClick={createVoucher} disabled={creating || !amount} className="gap-2">
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Create Voucher
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
