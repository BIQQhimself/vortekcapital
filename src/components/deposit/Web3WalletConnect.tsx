import { useState, useEffect, useMemo } from 'react';
import { useConnect, useAccount, useDisconnect, useBalance, useWriteContract, useWaitForTransactionReceipt, useReadContract, useSendTransaction } from 'wagmi';
import { parseUnits, parseEther } from 'viem';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Wallet, X, CheckCircle, Loader2, ExternalLink, Check, AlertCircle } from 'lucide-react';
import { DEPOSIT_ADDRESS, ERC20_ABI, detectInstalledWallets, supportedWallets, SUPPORTED_TOKENS, TokenId } from '@/config/web3';

interface Web3WalletConnectProps {
  amount: string;
  onSuccess: () => void;
}

export function Web3WalletConnect({ amount, onSuccess }: Web3WalletConnectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [installedWallets, setInstalledWallets] = useState<string[]>([]);
  const [selectedToken, setSelectedToken] = useState<TokenId>('usdt');
  const { toast } = useToast();
  const { user } = useAuth();
  
  const { connectors, connect, isPending: isConnecting } = useConnect();
  const { address, isConnected, connector } = useAccount();
  const { disconnect } = useDisconnect();
  const { data: bnbBalance } = useBalance({ address });

  const currentToken = SUPPORTED_TOKENS.find(t => t.id === selectedToken)!;
  
  // Read token balances for ERC20 tokens
  const { data: usdtBalance } = useReadContract({
    address: SUPPORTED_TOKENS.find(t => t.id === 'usdt')!.contract!,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
  });

  const { data: busdBalance } = useReadContract({
    address: SUPPORTED_TOKENS.find(t => t.id === 'busd')!.contract!,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
  });

  // Format balances
  const tokenBalances = useMemo(() => ({
    bnb: bnbBalance ? (Number(bnbBalance.value) / 1e18).toFixed(4) : '0.00',
    usdt: usdtBalance ? (Number(usdtBalance) / 1e18).toFixed(2) : '0.00',
    busd: busdBalance ? (Number(busdBalance) / 1e18).toFixed(2) : '0.00',
  }), [bnbBalance, usdtBalance, busdBalance]);

  const currentBalance = tokenBalances[selectedToken];
  
  // For ERC20 transfers
  const { 
    data: txHash, 
    writeContract, 
    isPending: isWritePending,
    error: writeError,
    reset: resetWrite
  } = useWriteContract();

  // For native BNB transfers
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

  // Detect installed wallets on mount
  useEffect(() => {
    const detected = detectInstalledWallets();
    setInstalledWallets(detected);
  }, []);

  // Handle transaction confirmation
  useEffect(() => {
    if (isConfirmed && activeTxHash && user) {
      recordTransaction(activeTxHash);
    }
  }, [isConfirmed, activeTxHash]);

  // Show errors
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
      
      const { error } = await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
          type: 'deposit',
          amount: parseFloat(amount),
          network,
          reference_id: hash,
          wallet_address: address,
          status: 'pending'
        });

      if (error) throw error;

      await supabase.from('activity_logs').insert({
        user_id: user.id,
        action_type: 'web3_deposit',
        description: `Web3 ${currentToken.symbol} deposit of ${amount} via ${connector?.name || 'wallet'}`,
        metadata: { tx_hash: hash, wallet_address: address, token: currentToken.symbol }
      });

      // Send admin notification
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

      toast({ 
        title: 'Deposit Submitted!', 
        description: `Your ${currentToken.symbol} transaction is being processed.` 
      });
      
      setIsOpen(false);
      onSuccess();
    } catch (error: any) {
      toast({ 
        title: 'Error', 
        description: error.message, 
        variant: 'destructive' 
      });
    }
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

    resetWrite();
    resetSend();
    
    if (currentToken.isNative) {
      // Send native BNB
      sendTransaction({
        to: DEPOSIT_ADDRESS,
        value: parseEther(amount),
      });
    } else {
      // Send ERC20 tokens
      writeContract({
        address: currentToken.contract!,
        abi: ERC20_ABI,
        functionName: 'transfer',
        args: [DEPOSIT_ADDRESS, parseUnits(amount, currentToken.decimals)],
      } as any);
    }
  };

  const getConnectorIcon = (connectorName: string) => {
    const name = connectorName.toLowerCase();
    if (name.includes('metamask')) return '🦊';
    if (name.includes('trust')) return '🛡️';
    if (name.includes('phantom')) return '👻';
    if (name.includes('exodus')) return '🚀';
    if (name.includes('walletconnect')) return '🔗';
    if (name.includes('coinbase')) return '🔵';
    return '💼';
  };

  const isWalletInstalled = (connectorName: string) => {
    const name = connectorName.toLowerCase();
    if (name.includes('walletconnect')) return true;
    return installedWallets.some(w => name.includes(w));
  };

  const sortedConnectors = useMemo(() => {
    return [...connectors].sort((a, b) => {
      const aInstalled = isWalletInstalled(a.name);
      const bInstalled = isWalletInstalled(b.name);
      if (aInstalled && !bInstalled) return -1;
      if (!aInstalled && bInstalled) return 1;
      if (a.name.includes('WalletConnect')) return 1;
      if (b.name.includes('WalletConnect')) return -1;
      return 0;
    });
  }, [connectors, installedWallets]);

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
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-foreground flex items-center gap-2">
                <Wallet className="h-5 w-5 text-primary" />
                {isConnected ? 'Send Deposit' : 'Connect Wallet'}
              </CardTitle>
              <Button 
                size="icon" 
                variant="ghost" 
                onClick={() => setIsOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isConnected ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    Connect your wallet to deposit {amount} in crypto
                  </p>
                  
                  {installedWallets.length > 0 && (
                    <div className="p-2 rounded-lg bg-green-500/10 border border-green-500/20">
                      <p className="text-xs text-green-500 flex items-center gap-1">
                        <Check className="h-3 w-3" />
                        Detected wallets: {installedWallets.map(w => 
                          supportedWallets.find(sw => sw.id === w)?.name
                        ).filter(Boolean).join(', ')}
                      </p>
                    </div>
                  )}
                  
                  <div className="space-y-2">
                    {sortedConnectors.map((c) => {
                      const installed = isWalletInstalled(c.name);
                      return (
                        <Button
                          key={c.uid}
                          variant="outline"
                          className={`w-full justify-start gap-3 h-14 ${installed ? 'border-green-500/30' : ''}`}
                          onClick={() => connect({ connector: c })}
                          disabled={isConnecting}
                        >
                          <span className="text-2xl">{getConnectorIcon(c.name)}</span>
                          <div className="text-left flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-medium">{c.name}</p>
                              {installed && !c.name.includes('WalletConnect') && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-500/20 text-green-500">
                                  Installed
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {c.name === 'WalletConnect' ? 'Scan QR with mobile wallet' : 'Browser extension'}
                            </p>
                          </div>
                          {isConnecting && <Loader2 className="h-4 w-4 animate-spin" />}
                        </Button>
                      );
                    })}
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
                      <span className="text-sm font-medium">Connected to {connector?.name}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 font-mono">
                      {address?.slice(0, 6)}...{address?.slice(-4)}
                    </p>
                  </div>

                  {/* Token Selection */}
                  <div className="space-y-2">
                    <Label>Select Token</Label>
                    <div className="grid grid-cols-3 gap-2">
                      {SUPPORTED_TOKENS.map((token) => (
                        <Button
                          key={token.id}
                          variant={selectedToken === token.id ? 'default' : 'outline'}
                          className="flex flex-col h-auto py-3"
                          onClick={() => setSelectedToken(token.id)}
                        >
                          <span className="text-xl">{token.icon}</span>
                          <span className="text-xs font-medium">{token.symbol}</span>
                          <span className="text-[10px] text-muted-foreground">
                            {tokenBalances[token.id]}
                          </span>
                        </Button>
                      ))}
                    </div>
                  </div>

                  {hasInsufficientBalance && (
                    <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                      <p className="text-xs text-destructive flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        Insufficient {currentToken.symbol} balance
                      </p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Amount to Send</Label>
                    <div className="p-3 rounded-lg bg-secondary border border-border">
                      <p className="text-lg font-bold text-foreground">{amount} {currentToken.symbol}</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Sending to</Label>
                    <div className="p-3 rounded-lg bg-secondary border border-border">
                      <code className="text-xs text-primary break-all">{DEPOSIT_ADDRESS}</code>
                    </div>
                  </div>

                  {!currentToken.isNative && (
                    <div className="p-2 rounded-lg bg-muted/50">
                      <p className="text-xs text-muted-foreground">
                        BNB for gas: {tokenBalances.bnb} BNB
                      </p>
                    </div>
                  )}

                  {activeTxHash && (
                    <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
                      <p className="text-xs text-muted-foreground">Transaction Hash:</p>
                      <a 
                        href={`https://bscscan.com/tx/${activeTxHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary flex items-center gap-1 hover:underline"
                      >
                        {activeTxHash.slice(0, 10)}...{activeTxHash.slice(-8)}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}

                  <Button
                    className="w-full"
                    onClick={handleSendTransaction}
                    disabled={isPending || isConfirming || hasInsufficientBalance}
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Confirm in Wallet...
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
                      `Send ${currentToken.symbol}`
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
