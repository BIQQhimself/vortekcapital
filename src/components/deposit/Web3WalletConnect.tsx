import { useState, useEffect, useMemo } from 'react';
import { useConnect, useAccount, useDisconnect, useBalance, useWriteContract, useWaitForTransactionReceipt, useReadContract, useSendTransaction } from 'wagmi';
import { parseUnits, parseEther } from 'viem';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Wallet, X, CheckCircle, Loader2, ExternalLink, AlertCircle } from 'lucide-react';
import { DEPOSIT_ADDRESS, ERC20_ABI, SUPPORTED_TOKENS, TokenId } from '@/config/web3';

interface Web3WalletConnectProps {
  amount: string;
  onSuccess: () => void;
}

export function Web3WalletConnect({ amount, onSuccess }: Web3WalletConnectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedToken, setSelectedToken] = useState<TokenId>('usdt');
  const { toast } = useToast();
  const { user } = useAuth();
  
  const { connectors, connect, isPending: isConnecting } = useConnect();
  const { address, isConnected, connector } = useAccount();
  const { disconnect: rawDisconnect } = useDisconnect();
  const disconnect = () => {
    try { rawDisconnect(); } catch { /* some connectors lack provider.disconnect */ }
  };
  const { data: bnbBalance } = useBalance({ address });

  const currentToken = SUPPORTED_TOKENS.find(t => t.id === selectedToken)!;

  // Read all ERC20 token balances
  const erc20Tokens = SUPPORTED_TOKENS.filter(t => !t.isNative);
  
  const tokenBalanceReads = erc20Tokens.map(token => 
    useReadContract({
      address: token.contract!,
      abi: ERC20_ABI,
      functionName: 'balanceOf',
      args: address ? [address] : undefined,
    })
  );

  const tokenBalances = useMemo(() => {
    const balances: Record<string, string> = {
      bnb: bnbBalance ? (Number(bnbBalance.value) / 1e18).toFixed(4) : '0.00',
    };
    erc20Tokens.forEach((token, i) => {
      const data = tokenBalanceReads[i]?.data;
      balances[token.id] = data ? (Number(data) / 1e18).toFixed(4) : '0.00';
    });
    return balances;
  }, [bnbBalance, ...tokenBalanceReads.map(r => r.data)]);

  const currentBalance = tokenBalances[selectedToken] || '0.00';
  
  const { 
    data: txHash, 
    writeContract, 
    isPending: isWritePending,
    error: writeError,
    reset: resetWrite
  } = useWriteContract();

  const {
    data: bnbTxHash,
    sendTransaction,
    isPending: isSendPending,
    error: sendError,
    reset: resetSend
  } = useSendTransaction();

  const activeTxHash = txHash || bnbTxHash;
  const isPending = isWritePending || isSendPending;
  const activeError = writeError || sendError;

  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash: activeTxHash,
  });

  useEffect(() => {
    if (isConfirmed && activeTxHash && user) {
      recordTransaction(activeTxHash);
    }
  }, [isConfirmed, activeTxHash]);

  useEffect(() => {
    if (activeError) {
      toast({ 
        title: 'Transaction Error', 
        description: activeError.message.slice(0, 100), 
        variant: 'destructive' 
      });
    }
  }, [activeError]);

  const recordTransaction = async (hash: string) => {
    if (!user) return;
    try {
      const network = currentToken.isNative ? 'bnb_native' : `${currentToken.id}_bep20`;
      
      await supabase.from('transactions').insert({
        user_id: user.id,
        type: 'deposit',
        amount: parseFloat(amount),
        network,
        reference_id: hash,
        wallet_address: address,
        status: 'pending'
      });

      await supabase.from('activity_logs').insert({
        user_id: user.id,
        action_type: 'web3_deposit',
        description: `Web3 ${currentToken.symbol} deposit of ${amount} via ${connector?.name || 'wallet'}`,
        metadata: { tx_hash: hash, wallet_address: address, token: currentToken.symbol }
      });

      await supabase.functions.invoke('send-admin-notification', {
        body: {
          type: 'deposit',
          data: {
            userEmail: user.email,
            userName: user.user_metadata?.full_name || 'User',
            amount: parseFloat(amount),
            network: `${currentToken.symbol} (Web3)`,
            timestamp: new Date().toLocaleString()
          }
        }
      });

      toast({ title: 'Deposit Submitted!', description: `Your ${currentToken.symbol} transaction is being processed.` });
      setIsOpen(false);
      onSuccess();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const handleSendTransaction = () => {
    if (!amount || parseFloat(amount) <= 0) {
      toast({ title: 'Invalid Amount', description: 'Please enter a valid amount', variant: 'destructive' });
      return;
    }
    resetWrite();
    resetSend();
    
    if (currentToken.isNative) {
      sendTransaction({ to: DEPOSIT_ADDRESS, value: parseEther(amount) });
    } else {
      writeContract({
        address: currentToken.contract!,
        abi: ERC20_ABI,
        functionName: 'transfer',
        args: [DEPOSIT_ADDRESS, parseUnits(amount, currentToken.decimals)],
      } as any);
    }
  };

  const getConnectorIcon = (name: string) => {
    const n = name.toLowerCase();
    if (n.includes('metamask')) return '🦊';
    if (n.includes('trust')) return '🛡️';
    if (n.includes('walletconnect')) return '🔗';
    if (n.includes('coinbase')) return '🔵';
    return '💼';
  };

  const hasInsufficientBalance = parseFloat(currentBalance) < parseFloat(amount || '0');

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
          <Card className="w-full max-w-md glass-card max-h-[90vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-foreground flex items-center gap-2 text-base">
                <Wallet className="h-5 w-5 text-primary" />
                {isConnected ? 'Send Deposit' : 'Connect Wallet'}
              </CardTitle>
              <Button size="icon" variant="ghost" onClick={() => setIsOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {!isConnected ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    Connect your wallet to deposit {amount} in crypto
                  </p>
                  <div className="space-y-2">
                    {connectors.map((c) => (
                      <Button
                        key={c.uid}
                        variant="outline"
                        className="w-full justify-start gap-3 h-12"
                        onClick={() => connect({ connector: c })}
                        disabled={isConnecting}
                      >
                        <span className="text-xl">{getConnectorIcon(c.name)}</span>
                        <div className="text-left flex-1">
                          <p className="font-medium text-sm">{c.name}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {c.name === 'WalletConnect' ? 'Scan QR with mobile wallet' : 'Browser extension'}
                          </p>
                        </div>
                        {isConnecting && <Loader2 className="h-4 w-4 animate-spin" />}
                      </Button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                    <div className="flex items-center gap-2 text-green-500">
                      <CheckCircle className="h-4 w-4" />
                      <span className="text-sm font-medium">Connected via {connector?.name}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 font-mono">
                      {address?.slice(0, 6)}...{address?.slice(-4)}
                    </p>
                  </div>

                  {/* Token Selection */}
                  <div className="space-y-2">
                    <Label className="text-xs">Select Token</Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {SUPPORTED_TOKENS.map((token) => (
                        <Button
                          key={token.id}
                          variant={selectedToken === token.id ? 'default' : 'outline'}
                          className="flex flex-col h-auto py-2 px-1"
                          size="sm"
                          onClick={() => setSelectedToken(token.id)}
                        >
                          <span className="text-lg">{token.icon}</span>
                          <span className="text-[10px] font-bold">{token.symbol}</span>
                          <span className="text-[9px] text-muted-foreground">
                            {tokenBalances[token.id] || '0.00'}
                          </span>
                        </Button>
                      ))}
                    </div>
                  </div>

                  {hasInsufficientBalance && (
                    <div className="p-2 rounded-lg bg-destructive/10 border border-destructive/20">
                      <p className="text-xs text-destructive flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        Insufficient {currentToken.symbol} balance
                      </p>
                    </div>
                  )}

                  <div className="p-3 rounded-lg bg-secondary border border-border">
                    <p className="text-xs text-muted-foreground">Amount</p>
                    <p className="text-lg font-bold text-foreground">{amount} {currentToken.symbol}</p>
                  </div>

                  <div className="p-2 rounded-lg bg-secondary border border-border">
                    <p className="text-[10px] text-muted-foreground">Sending to</p>
                    <code className="text-[10px] text-primary break-all">{DEPOSIT_ADDRESS}</code>
                  </div>

                  {!currentToken.isNative && (
                    <p className="text-[10px] text-muted-foreground px-1">
                      Gas: {tokenBalances.bnb} BNB available
                    </p>
                  )}

                  {activeTxHash && (
                    <div className="p-2 rounded-lg bg-primary/10 border border-primary/20">
                      <a 
                        href={`https://bscscan.com/tx/${activeTxHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary flex items-center gap-1 hover:underline"
                      >
                        View on BscScan <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}

                  <Button
                    className="w-full"
                    onClick={handleSendTransaction}
                    disabled={isPending || isConfirming || hasInsufficientBalance}
                  >
                    {isPending ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Confirm in Wallet...</>
                    ) : isConfirming ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Confirming...</>
                    ) : isConfirmed ? (
                      <><CheckCircle className="h-4 w-4 mr-2" /> Confirmed!</>
                    ) : (
                      `Send ${amount} ${currentToken.symbol}`
                    )}
                  </Button>

                  <Button variant="ghost" size="sm" className="w-full" onClick={() => disconnect()}>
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
