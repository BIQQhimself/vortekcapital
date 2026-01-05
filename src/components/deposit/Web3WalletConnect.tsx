import { useState, useEffect } from 'react';
import { useConnect, useAccount, useDisconnect, useBalance, useSendTransaction, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther, parseUnits } from 'viem';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Wallet, X, CheckCircle, Loader2, ExternalLink } from 'lucide-react';

const DEPOSIT_ADDRESS = '0xf10611c621Ecd32Ed5207f6f160cACe55C953692' as `0x${string}`;

interface Web3WalletConnectProps {
  amount: string;
  onSuccess: () => void;
}

export function Web3WalletConnect({ amount, onSuccess }: Web3WalletConnectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();
  
  const { connectors, connect, isPending: isConnecting, error: connectError } = useConnect();
  const { address, isConnected, connector } = useAccount();
  const { disconnect } = useDisconnect();
  const { data: balance } = useBalance({ address });
  
  // Format balance for display
  const formattedBalance = balance 
    ? (Number(balance.value) / Math.pow(10, balance.decimals)).toFixed(4)
    : '0';
  
  const { 
    data: txHash, 
    sendTransaction, 
    isPending: isSendPending,
    error: sendError 
  } = useSendTransaction();

  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  // Handle transaction confirmation
  useEffect(() => {
    if (isConfirmed && txHash && user) {
      recordTransaction(txHash);
    }
  }, [isConfirmed, txHash]);

  // Show errors
  useEffect(() => {
    if (connectError) {
      toast({ 
        title: 'Connection Error', 
        description: connectError.message, 
        variant: 'destructive' 
      });
    }
    if (sendError) {
      toast({ 
        title: 'Transaction Error', 
        description: sendError.message, 
        variant: 'destructive' 
      });
      setIsSending(false);
    }
  }, [connectError, sendError]);

  const recordTransaction = async (hash: string) => {
    if (!user) return;
    
    try {
      const { error } = await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
          type: 'deposit',
          amount: parseFloat(amount),
          network: 'bep20',
          reference_id: hash,
          wallet_address: address,
          status: 'pending'
        });

      if (error) throw error;

      await supabase.from('activity_logs').insert({
        user_id: user.id,
        action_type: 'web3_deposit',
        description: `Web3 deposit of $${amount} via ${connector?.name || 'wallet'}`,
        metadata: { tx_hash: hash, wallet_address: address }
      });

      toast({ 
        title: 'Deposit Submitted!', 
        description: 'Your transaction is being processed.' 
      });
      
      setIsOpen(false);
      disconnect();
      onSuccess();
    } catch (error: any) {
      toast({ 
        title: 'Error', 
        description: error.message, 
        variant: 'destructive' 
      });
    }
    setIsSending(false);
  };

  const handleSendTransaction = () => {
    if (!amount || parseFloat(amount) <= 0) {
      toast({ 
        title: 'Invalid Amount', 
        description: 'Please enter a valid amount', 
        variant: 'destructive' 
      });
      return;
    }

    setIsSending(true);
    
    // Send native BNB to the deposit address
    sendTransaction({
      to: DEPOSIT_ADDRESS,
      value: parseEther(amount),
    });
  };

  const getConnectorIcon = (connectorName: string) => {
    const name = connectorName.toLowerCase();
    if (name.includes('metamask')) return '🦊';
    if (name.includes('trust')) return '🛡️';
    if (name.includes('phantom')) return '👻';
    if (name.includes('exodus')) return '🚀';
    if (name.includes('walletconnect')) return '🔗';
    return '💼';
  };

  return (
    <>
      <Button
        variant="outline"
        className="w-full border-primary/50 hover:bg-primary/10"
        onClick={() => setIsOpen(true)}
        disabled={!amount || parseFloat(amount) <= 0}
      >
        <Wallet className="h-4 w-4 mr-2" />
        Connect Web3 Wallet
      </Button>

      {isOpen && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-md glass-card">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-foreground flex items-center gap-2">
                <Wallet className="h-5 w-5 text-primary" />
                {isConnected ? 'Send Deposit' : 'Connect Wallet'}
              </CardTitle>
              <Button 
                size="icon" 
                variant="ghost" 
                onClick={() => {
                  setIsOpen(false);
                  if (isConnected) disconnect();
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isConnected ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    Connect your wallet to deposit {amount} BNB directly
                  </p>
                  
                  <div className="space-y-2">
                    {connectors.map((c) => (
                      <Button
                        key={c.uid}
                        variant="outline"
                        className="w-full justify-start gap-3 h-14"
                        onClick={() => connect({ connector: c })}
                        disabled={isConnecting}
                      >
                        <span className="text-2xl">{getConnectorIcon(c.name)}</span>
                        <div className="text-left">
                          <p className="font-medium">{c.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {c.name === 'WalletConnect' ? 'Scan QR code with mobile wallet' : 'Browser extension'}
                          </p>
                        </div>
                        {isConnecting && <Loader2 className="h-4 w-4 animate-spin ml-auto" />}
                      </Button>
                    ))}
                  </div>

                  <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
                    <p className="text-xs text-muted-foreground">
                      <strong>Tip:</strong> Use WalletConnect to connect mobile wallets like MetaMask Mobile, Trust Wallet, or Phantom
                    </p>
                  </div>
                </>
              ) : (
                <>
                  {/* Connected State */}
                  <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/20">
                    <div className="flex items-center gap-2 text-green-500">
                      <CheckCircle className="h-4 w-4" />
                      <span className="text-sm font-medium">Connected</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 font-mono">
                      {address?.slice(0, 6)}...{address?.slice(-4)}
                    </p>
                    {balance && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Balance: {formattedBalance} {balance.symbol}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label>Amount to Send</Label>
                    <div className="p-3 rounded-lg bg-secondary border border-border">
                      <p className="text-lg font-bold text-foreground">{amount} BNB</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Sending to</Label>
                    <div className="p-3 rounded-lg bg-secondary border border-border">
                      <code className="text-xs text-primary break-all">{DEPOSIT_ADDRESS}</code>
                    </div>
                  </div>

                  {txHash && (
                    <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
                      <p className="text-xs text-muted-foreground">Transaction Hash:</p>
                      <a 
                        href={`https://bscscan.com/tx/${txHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary flex items-center gap-1 hover:underline"
                      >
                        {txHash.slice(0, 10)}...{txHash.slice(-8)}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}

                  <Button
                    className="w-full"
                    onClick={handleSendTransaction}
                    disabled={isSending || isSendPending || isConfirming}
                  >
                    {isSending || isSendPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Sending...
                      </>
                    ) : isConfirming ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Confirming...
                      </>
                    ) : isConfirmed ? (
                      <>
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Confirmed!
                      </>
                    ) : (
                      'Send Transaction'
                    )}
                  </Button>

                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => disconnect()}
                  >
                    Disconnect Wallet
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
