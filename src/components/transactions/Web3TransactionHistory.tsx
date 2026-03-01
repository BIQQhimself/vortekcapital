import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { Wallet, ExternalLink, Loader2, Copy, CheckCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface Web3Transaction {
  id: string;
  amount: number;
  status: string;
  created_at: string;
  network: string | null;
  wallet_address: string | null;
  reference_id: string | null;
}

function CopyableAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const copy = async () => {
    await navigator.clipboard.writeText(address);
    setCopied(true);
    toast({ title: "Copied!", description: "Wallet address copied" });
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={copy} className="text-xs text-muted-foreground font-mono flex items-center gap-1 hover:text-primary transition-colors">
      From: {address.slice(0, 8)}...{address.slice(-6)}
      {copied ? <CheckCircle className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3 opacity-50" />}
    </button>
  );
}

export function Web3TransactionHistory() {
  const [transactions, setTransactions] = useState<Web3Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      fetchWeb3Transactions();
    }
  }, [user]);

  const fetchWeb3Transactions = async () => {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', user?.id)
      .eq('type', 'deposit')
      .not('reference_id', 'is', null)
      .order('created_at', { ascending: false });

    if (!error && data) {
      // Filter for Web3 transactions (those with tx hash in reference_id)
      const web3Txs = data.filter(tx => 
        tx.reference_id && tx.reference_id.startsWith('0x')
      );
      setTransactions(web3Txs);
    }
    setLoading(false);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return 'bg-green-500/20 text-green-500 border-green-500/30';
      case 'pending':
        return 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30';
      case 'rejected':
        return 'bg-red-500/20 text-red-500 border-red-500/30';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const getBscScanUrl = (txHash: string) => {
    return `https://bscscan.com/tx/${txHash}`;
  };

  if (loading) {
    return (
      <Card className="glass-card">
        <CardContent className="py-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  if (transactions.length === 0) {
    return null; // Don't show if no Web3 transactions
  }

  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle className="text-foreground flex items-center gap-2">
          <Wallet className="h-5 w-5 text-primary" />
          Web3 Wallet Deposits
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {transactions.map((tx) => (
            <div
              key={tx.id}
              className="p-4 rounded-lg bg-secondary/50 border border-border"
            >
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-green-500">
                      +${tx.amount.toLocaleString()}
                    </span>
                    <Badge className={`${getStatusColor(tx.status)} text-xs`}>
                      {tx.status}
                    </Badge>
                    {tx.network && (
                      <Badge variant="outline" className="text-xs">
                        {tx.network.toUpperCase()}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(tx.created_at), 'MMM dd, yyyy HH:mm')}
                  </p>
                    {tx.wallet_address && (
                      <CopyableAddress address={tx.wallet_address} />
                    )}
                </div>
                {tx.reference_id && (
                  <a
                    href={getBscScanUrl(tx.reference_id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    View on BSCScan
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
