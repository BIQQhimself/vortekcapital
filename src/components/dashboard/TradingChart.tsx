import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Activity, Zap, Radio, Wifi } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Area,
  AreaChart,
} from "recharts";

interface CryptoData {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  price_change_percentage_24h: number;
  image: string;
  sparkline_in_7d?: { price: number[] };
  high_24h: number;
  low_24h: number;
  total_volume: number;
  market_cap: number;
}

interface CandleData {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function generateCandleData(prices: number[]): CandleData[] {
  const candles: CandleData[] = [];
  const step = Math.floor(prices.length / 24);
  
  for (let i = 0; i < 24; i++) {
    const start = i * step;
    const end = Math.min(start + step, prices.length);
    const segment = prices.slice(start, end);
    
    if (segment.length > 0) {
      candles.push({
        time: `${i}:00`,
        open: segment[0],
        close: segment[segment.length - 1],
        high: Math.max(...segment),
        low: Math.min(...segment),
        volume: Math.random() * 1000000,
      });
    }
  }
  
  return candles;
}

function UltraFuturisticChart({ data, isPositive }: { data: CandleData[]; isPositive: boolean }) {
  if (!data.length) return null;
  
  const chartData = data.map(d => ({ ...d, value: d.close }));
  const gradientId = `ultraGradient-${Math.random().toString(36).substr(2, 9)}`;
  const glowId = `ultraGlow-${Math.random().toString(36).substr(2, 9)}`;

  return (
    <div className="h-20 sm:h-24 w-full relative overflow-hidden rounded-lg">
      {/* Animated grid background */}
      <div className="absolute inset-0 opacity-20">
        <svg className="w-full h-full">
          <defs>
            <pattern id="futuristicGrid" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 10 0 L 0 0 0 10" fill="none" stroke="currentColor" strokeWidth="0.3" className="text-primary" />
            </pattern>
            <linearGradient id="gridFade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="white" stopOpacity="0.5" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </linearGradient>
            <mask id="gridMask">
              <rect width="100%" height="100%" fill="url(#gridFade)" />
            </mask>
          </defs>
          <rect width="100%" height="100%" fill="url(#futuristicGrid)" mask="url(#gridMask)" />
        </svg>
      </div>
      
      {/* Scanlines effect */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03]"
        style={{
          backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.1) 2px, rgba(255,255,255,0.1) 4px)'
        }}
      />
      
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 5, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isPositive ? "#22c55e" : "#ef4444"} stopOpacity={0.6} />
              <stop offset="50%" stopColor={isPositive ? "#22c55e" : "#ef4444"} stopOpacity={0.2} />
              <stop offset="100%" stopColor={isPositive ? "#22c55e" : "#ef4444"} stopOpacity={0} />
            </linearGradient>
            <filter id={glowId}>
              <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
              <feMerge>
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>
          <Area
            type="monotone"
            dataKey="value"
            stroke={isPositive ? "#22c55e" : "#ef4444"}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            filter={`url(#${glowId})`}
          />
        </AreaChart>
      </ResponsiveContainer>
      
      {/* Animated pulse line */}
      <div 
        className="absolute bottom-0 left-0 right-0 h-[2px]"
        style={{
          background: `linear-gradient(90deg, transparent, ${isPositive ? '#22c55e' : '#ef4444'}, transparent)`,
          animation: 'pulse 2s ease-in-out infinite'
        }}
      />
    </div>
  );
}

function CryptoCard({ crypto, isSelected, onClick }: { crypto: CryptoData; isSelected: boolean; onClick: () => void }) {
  const candleData = crypto.sparkline_in_7d?.price 
    ? generateCandleData(crypto.sparkline_in_7d.price)
    : [];
  const isPositive = crypto.price_change_percentage_24h >= 0;

  return (
    <button
      onClick={onClick}
      className={`relative p-2 sm:p-3 rounded-xl transition-all duration-500 text-left group overflow-hidden ${
        isSelected
          ? "bg-gradient-to-br from-primary/30 via-primary/10 to-transparent border-2 border-primary shadow-[0_0_30px_rgba(234,179,8,0.3)]"
          : "bg-gradient-to-br from-secondary/40 via-secondary/20 to-transparent border border-border/30 hover:border-primary/50 hover:shadow-[0_0_20px_rgba(234,179,8,0.15)]"
      }`}
    >
      {/* Animated corner accents */}
      <div className="absolute top-0 left-0 w-3 h-3 sm:w-4 sm:h-4">
        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-primary to-transparent" />
        <div className="absolute top-0 left-0 h-full w-[2px] bg-gradient-to-b from-primary to-transparent" />
      </div>
      <div className="absolute top-0 right-0 w-3 h-3 sm:w-4 sm:h-4">
        <div className="absolute top-0 right-0 w-full h-[2px] bg-gradient-to-l from-primary to-transparent" />
        <div className="absolute top-0 right-0 h-full w-[2px] bg-gradient-to-b from-primary to-transparent" />
      </div>
      <div className="absolute bottom-0 left-0 w-3 h-3 sm:w-4 sm:h-4">
        <div className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-primary to-transparent" />
        <div className="absolute bottom-0 left-0 h-full w-[2px] bg-gradient-to-t from-primary to-transparent" />
      </div>
      <div className="absolute bottom-0 right-0 w-3 h-3 sm:w-4 sm:h-4">
        <div className="absolute bottom-0 right-0 w-full h-[2px] bg-gradient-to-l from-primary to-transparent" />
        <div className="absolute bottom-0 right-0 h-full w-[2px] bg-gradient-to-t from-primary to-transparent" />
      </div>
      
      {/* Holographic shimmer effect */}
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        style={{
          background: 'linear-gradient(105deg, transparent 20%, rgba(234,179,8,0.1) 40%, rgba(234,179,8,0.2) 50%, rgba(234,179,8,0.1) 60%, transparent 80%)',
          animation: 'shimmer 3s infinite'
        }}
      />
      
      {/* Header with icon and stats */}
      <div className="flex items-center gap-1.5 sm:gap-2 mb-2 relative z-10">
        <div className="relative">
          <img src={crypto.image} alt={crypto.name} className="w-5 h-5 sm:w-6 sm:h-6 rounded-full ring-1 ring-border" />
          <div className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full ${isPositive ? 'bg-green-500' : 'bg-red-500'} animate-pulse`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-foreground text-xs sm:text-sm truncate tracking-wider">
            {crypto.symbol.toUpperCase()}
          </p>
        </div>
        <div className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] sm:text-xs font-bold ${
          isPositive ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
        }`}>
          {isPositive ? <TrendingUp className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> : <TrendingDown className="h-2.5 w-2.5 sm:h-3 sm:w-3" />}
          <span>{Math.abs(crypto.price_change_percentage_24h)?.toFixed(1)}%</span>
        </div>
      </div>
      
      {/* Price */}
      <p className="text-sm sm:text-lg font-black text-foreground mb-2 font-mono tracking-tight">
        ${crypto.current_price.toLocaleString(undefined, { 
          minimumFractionDigits: crypto.current_price < 1 ? 4 : 2,
          maximumFractionDigits: crypto.current_price < 1 ? 6 : 2
        })}
      </p>
      
      {/* Chart */}
      <UltraFuturisticChart data={candleData} isPositive={isPositive} />
      
      {/* Volume bar */}
      <div className="mt-2 relative z-10">
        <div className="flex justify-between text-[8px] sm:text-[10px] text-muted-foreground mb-1">
          <span className="flex items-center gap-1">
            <span className="inline-block w-1 h-1 rounded-full bg-green-500" />
            H: ${crypto.high_24h?.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-1 h-1 rounded-full bg-red-500" />
            L: ${crypto.low_24h?.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </span>
        </div>
        <div className="h-1 bg-secondary/50 rounded-full overflow-hidden">
          <div 
            className="h-full rounded-full bg-gradient-to-r from-primary/50 via-primary to-primary/50"
            style={{ 
              width: `${Math.min(100, ((crypto.current_price - crypto.low_24h) / (crypto.high_24h - crypto.low_24h)) * 100)}%`,
              boxShadow: '0 0 10px rgba(234,179,8,0.5)'
            }}
          />
        </div>
      </div>
    </button>
  );
}

export function TradingChart() {
  const [cryptos, setCryptos] = useState<CryptoData[]>([]);
  const [selectedCrypto, setSelectedCrypto] = useState<CryptoData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCryptos();
    const interval = setInterval(fetchCryptos, 60000);
    return () => clearInterval(interval);
  }, []);

  const fetchCryptos = async () => {
    try {
      const response = await fetch(
        "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=24&page=1&sparkline=true"
      );
      const data = await response.json();
      setCryptos(data);
      if (!selectedCrypto && data.length > 0) {
        setSelectedCrypto(data[0]);
      }
    } catch (error) {
      console.error("Failed to fetch crypto data:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Card className="bg-background/40 backdrop-blur-md border-border/50 relative overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-foreground flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary animate-pulse" />
            Live Trading Terminal
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-3">
            {[...Array(12)].map((_, i) => (
              <div key={i} className="h-36 sm:h-44 rounded-xl bg-gradient-to-br from-secondary/50 to-secondary/20 animate-pulse" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const featured = selectedCrypto || cryptos[0];
  const fmtPrice = (n?: number) =>
    n == null ? "—" : `$${n.toLocaleString(undefined, { minimumFractionDigits: n < 1 ? 4 : 2, maximumFractionDigits: n < 1 ? 6 : 2 })}`;

  return (
    <Card className="prestige-card kinetic-glass overflow-hidden relative border-border/60">
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-accent/60 to-transparent" />

      <CardHeader className="pb-3 relative">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-foreground flex items-center gap-3">
            <div className="relative">
              <Activity className="h-5 w-5 text-accent" />
              <div className="absolute inset-0 animate-ping opacity-40">
                <Activity className="h-5 w-5 text-accent" />
              </div>
            </div>
            <div>
              <span className="eyebrow">Live market depth</span>
              <p className="text-base sm:text-lg font-display font-bold tracking-tight mt-0.5">Vortek trading desk</p>
            </div>
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-[10px] border-success/40 text-success gap-1 tabular-nums">
              <Radio className="h-2.5 w-2.5" /> {cryptos.filter(c => c.price_change_percentage_24h >= 0).length} bid
            </Badge>
            <Badge variant="outline" className="text-[10px] border-destructive/40 text-destructive gap-1 tabular-nums">
              <Radio className="h-2.5 w-2.5" /> {cryptos.filter(c => c.price_change_percentage_24h < 0).length} offer
            </Badge>
            <Badge variant="outline" className="text-[10px] border-accent/40 text-accent gap-1">
              <Wifi className="h-2.5 w-2.5" /> {cryptos.length} pairs
            </Badge>
          </div>
        </div>
      </CardHeader>

      {/* Featured ribbon for selected pair */}
      {featured && (
        <div className="mx-2 sm:mx-4 mb-3 rounded-xl border border-border/60 bg-gradient-to-r from-card via-card/70 to-card relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-prestige opacity-10 pointer-events-none" />
          <div className="relative grid grid-cols-2 md:grid-cols-5 gap-4 p-4">
            <div className="flex items-center gap-3 md:col-span-2">
              <img src={featured.image} alt={featured.name} className="w-10 h-10 rounded-full ring-1 ring-border" />
              <div>
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Featured pair</p>
                <p className="font-display font-bold tracking-tight text-lg">{featured.symbol.toUpperCase()} / USDT</p>
                <p className="text-[10px] text-muted-foreground">{featured.name}</p>
              </div>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Mark price</p>
              <p className="font-mono tabular-nums text-lg font-bold text-foreground">{fmtPrice(featured.current_price)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">24h change</p>
              <p className={`font-mono tabular-nums text-lg font-bold ${featured.price_change_percentage_24h >= 0 ? 'text-success' : 'text-destructive'}`}>
                {featured.price_change_percentage_24h >= 0 ? '+' : ''}{featured.price_change_percentage_24h?.toFixed(2)}%
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">24h range</p>
              <p className="font-mono tabular-nums text-xs text-muted-foreground">
                <span className="text-destructive">{fmtPrice(featured.low_24h)}</span>
                <span className="mx-1">·</span>
                <span className="text-success">{fmtPrice(featured.high_24h)}</span>
              </p>
              <div className="mt-1 h-1 bg-secondary/50 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-gold"
                  style={{ width: `${Math.min(100, ((featured.current_price - featured.low_24h) / Math.max(1e-9, featured.high_24h - featured.low_24h)) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <CardContent className="p-2 sm:p-4 pt-0">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-3">
          {cryptos.map((crypto) => (
            <CryptoCard
              key={crypto.id}
              crypto={crypto}
              isSelected={selectedCrypto?.id === crypto.id}
              onClick={() => setSelectedCrypto(crypto)}
            />
          ))}
        </div>

        <div className="mt-4 pt-4 border-t border-border/40 flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-widest text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Zap className="h-3 w-3 text-accent" /> Aggregated spot feed · CoinGecko
          </span>
          <span className="flex items-center gap-3 normal-case tracking-normal text-[11px]">
            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> {cryptos.filter(c => c.price_change_percentage_24h >= 0).length} gainers</span>
            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-destructive animate-pulse" /> {cryptos.filter(c => c.price_change_percentage_24h < 0).length} losers</span>
          </span>
        </div>
      </CardContent>

      <style>{`
        @keyframes shimmer { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
        @keyframes slideRight { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
      `}</style>
    </Card>
  );
}
