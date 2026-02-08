import { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { AssetLogo } from './AssetLogos';

interface TickerAsset {
  symbol: string;
  name: string;
  price: number;
  change: number;
}

const TICKER_ASSETS: TickerAsset[] = [
  { symbol: 'BTC/USD', name: 'Bitcoin', price: 43250.50, change: 2.35 },
  { symbol: 'ETH/USD', name: 'Ethereum', price: 2285.75, change: 1.82 },
  { symbol: 'EUR/USD', name: 'EUR/USD', price: 1.0925, change: 0.12 },
  { symbol: 'GBP/USD', name: 'GBP/USD', price: 1.2687, change: -0.08 },
  { symbol: 'XAU/USD', name: 'Gold', price: 2025.30, change: 0.45 },
  { symbol: 'USD/JPY', name: 'USD/JPY', price: 149.52, change: 0.25 },
  { symbol: 'SOL/USD', name: 'Solana', price: 98.75, change: 4.12 },
  { symbol: 'AAPL', name: 'Apple', price: 182.52, change: 0.85 },
  { symbol: 'TSLA', name: 'Tesla', price: 248.25, change: 2.85 },
  { symbol: 'NVDA', name: 'NVIDIA', price: 725.50, change: 3.25 },
  { symbol: 'XAG/USD', name: 'Silver', price: 23.45, change: -0.32 },
  { symbol: 'OIL/USD', name: 'Crude Oil', price: 78.25, change: 1.15 },
];

export function AssetTicker() {
  const [assets, setAssets] = useState<TickerAsset[]>(TICKER_ASSETS);

  // Simulate small price fluctuations
  useEffect(() => {
    const interval = setInterval(() => {
      setAssets(prev =>
        prev.map(a => {
          const fluctuation = (Math.random() - 0.5) * 0.001 * a.price;
          const newPrice = a.price + fluctuation;
          const newChange = a.change + (Math.random() - 0.5) * 0.05;
          return { ...a, price: newPrice, change: newChange };
        })
      );
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const tickerContent = (
    <div className="flex items-center gap-6">
      {assets.map((asset) => (
        <div key={asset.symbol} className="flex items-center gap-2 whitespace-nowrap">
          <AssetLogo symbol={asset.symbol} className="w-4 h-4" />
          <span className="text-xs font-medium text-foreground/80">{asset.symbol}</span>
          <span className="text-xs font-mono text-foreground">
            {asset.price < 10
              ? asset.price.toFixed(4)
              : asset.price.toFixed(2)}
          </span>
          <span className={`text-[10px] font-medium flex items-center gap-0.5 ${
            asset.change >= 0 ? 'text-green-400' : 'text-red-400'
          }`}>
            {asset.change >= 0 ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
            {asset.change >= 0 ? '+' : ''}{asset.change.toFixed(2)}%
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <div className="w-full h-8 bg-background/80 border-b border-border/30 overflow-hidden relative">
      <div className="absolute inset-0 flex items-center">
        <div className="flex items-center animate-ticker">
          {tickerContent}
          <div className="w-8" />
          {tickerContent}
        </div>
      </div>
      {/* Fade edges */}
      <div className="absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-background/80 to-transparent z-10" />
      <div className="absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background/80 to-transparent z-10" />
    </div>
  );
}
