import { useEffect } from 'react';
import { useConnect, useAccount, useDisconnect } from 'wagmi';
import { Button } from '@/components/ui/button';
import { Wallet, CheckCircle, Loader2, X } from 'lucide-react';
import { useState } from 'react';

interface Web3WithdrawConnectProps {
  onAddressConnected: (address: string) => void;
  onNetworkDetected?: (network: string) => void;
}

export function Web3WithdrawConnect({ onAddressConnected, onNetworkDetected }: Web3WithdrawConnectProps) {
  const [showConnectors, setShowConnectors] = useState(false);
  const { connectors, connect, isPending } = useConnect();
  const { address, isConnected, connector } = useAccount();
  const { disconnect: rawDisconnect } = useDisconnect();
  const disconnect = () => {
    try { rawDisconnect(); } catch { /* swallow connector-level disconnect errors */ }
  };

  useEffect(() => {
    if (isConnected && address) {
      onAddressConnected(address);
      onNetworkDetected?.('bep20');
      setShowConnectors(false);
    }
  }, [isConnected, address]);

  const getConnectorIcon = (name: string) => {
    const n = name.toLowerCase();
    if (n.includes('metamask')) return '🦊';
    if (n.includes('trust')) return '🛡️';
    if (n.includes('walletconnect')) return '🔗';
    if (n.includes('coinbase')) return '🔵';
    return '💼';
  };

  if (isConnected && address) {
    return (
      <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-green-500">
            <CheckCircle className="h-4 w-4" />
            <span className="text-xs font-medium">Connected via {connector?.name}</span>
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-6 px-2 text-xs text-muted-foreground hover:text-destructive"
            onClick={() => disconnect()}
          >
            <X className="h-3 w-3 mr-1" /> Disconnect
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-1 font-mono">
          {address.slice(0, 6)}...{address.slice(-4)}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        className="w-full border-primary/50 hover:bg-primary/10"
        onClick={() => setShowConnectors(!showConnectors)}
      >
        <Wallet className="h-4 w-4 mr-2" />
        Connect Wallet to Auto-Fill Address
      </Button>

      {showConnectors && (
        <div className="space-y-1.5 p-3 rounded-lg border border-border bg-secondary/50">
          <p className="text-xs text-muted-foreground mb-2">Select your wallet:</p>
          {connectors.map((c) => (
            <Button
              key={c.uid}
              type="button"
              variant="ghost"
              className="w-full justify-start gap-2 h-10"
              onClick={() => connect({ connector: c })}
              disabled={isPending}
            >
              <span className="text-lg">{getConnectorIcon(c.name)}</span>
              <span className="text-sm">{c.name}</span>
              {isPending && <Loader2 className="h-3 w-3 animate-spin ml-auto" />}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
