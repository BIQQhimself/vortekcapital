import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Activity } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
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

function CandlestickBar({ x, y, width, height, open, close, high, low, yScale }: any) {
  const isGreen = close >= open;
  const color = isGreen ? "#22c55e" : "#ef4444";
  const bodyTop = Math.min(yScale(open), yScale(close));
  const bodyHeight = Math.abs(yScale(close) - yScale(open)) || 2;
  const wickX = x + width / 2;
  
  return (
    <g>
      {/* Wick */}
      <line
        x1={wickX}
        y1={yScale(high)}
        x2={wickX}
        y2={yScale(low)}
        stroke={color}
        strokeWidth={1}
      />
      {/* Body */}
      <rect
        x={x + width * 0.2}
        y={bodyTop}
        width={width * 0.6}
        height={Math.max(bodyHeight, 2)}
        fill={isGreen ? color : color}
        stroke={color}
        strokeWidth={1}
        rx={1}
      />
      {/* Glow effect */}
      <rect
        x={x + width * 0.2}
        y={bodyTop}
        width={width * 0.6}
        height={Math.max(bodyHeight, 2)}
        fill={color}
        opacity={0.3}
        filter="blur(3px)"
        rx={1}
      />
    </g>
  );
}

function MiniCandleChart({ data, isPositive }: { data: CandleData[]; isPositive: boolean }) {
  if (!data.length) return null;
  
  const allValues = data.flatMap(d => [d.high, d.low]);
  const minY = Math.min(...allValues);
  const maxY = Math.max(...allValues);
  const range = maxY - minY || 1;
  
  const yScale = (val: number) => {
    return 80 - ((val - minY) / range) * 70;
  };

  return (
    <div className="h-24 w-full relative overflow-hidden rounded-lg bg-gradient-to-b from-background/50 to-background/20 border border-border/30">
      {/* Grid lines */}
      <svg className="absolute inset-0 w-full h-full opacity-20">
        <defs>
          <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-muted-foreground" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
      </svg>
      
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
          <defs>
            <linearGradient id={`volumeGradient-${isPositive}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isPositive ? "#22c55e" : "#ef4444"} stopOpacity={0.4} />
              <stop offset="100%" stopColor={isPositive ? "#22c55e" : "#ef4444"} stopOpacity={0.1} />
            </linearGradient>
            <filter id="glow">
              <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
              <feMerge>
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>
          <Bar 
            dataKey="volume" 
            fill={`url(#volumeGradient-${isPositive})`}
            opacity={0.3}
            yAxisId="volume"
          />
          <Line
            type="monotone"
            dataKey="close"
            stroke={isPositive ? "#22c55e" : "#ef4444"}
            strokeWidth={2}
            dot={false}
            filter="url(#glow)"
            yAxisId="price"
          />
          <YAxis hide yAxisId="price" domain={[minY * 0.999, maxY * 1.001]} />
          <YAxis hide yAxisId="volume" />
        </ComposedChart>
      </ResponsiveContainer>
      
      {/* Scanline effect */}
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-transparent via-primary/5 to-transparent animate-pulse" />
    </div>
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
      <Card className="glass-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-foreground flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary animate-pulse" />
            Live Trading
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-36 rounded-lg bg-secondary/50 animate-pulse" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card overflow-hidden">
      <CardHeader className="pb-3 relative">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-50" />
        <CardTitle className="text-foreground flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          Live Trading
          <Badge variant="outline" className="ml-2 text-xs animate-pulse border-primary/50 text-primary">
            LIVE
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {cryptos.map((crypto) => {
            const candleData = crypto.sparkline_in_7d?.price 
              ? generateCandleData(crypto.sparkline_in_7d.price)
              : [];
            const isPositive = crypto.price_change_percentage_24h >= 0;

            return (
              <button
                key={crypto.id}
                onClick={() => setSelectedCrypto(crypto)}
                className={`relative p-3 rounded-xl transition-all duration-300 text-left group ${
                  selectedCrypto?.id === crypto.id
                    ? "bg-primary/20 border border-primary/50 shadow-lg shadow-primary/20"
                    : "bg-secondary/30 hover:bg-secondary/50 border border-transparent hover:border-border/50"
                }`}
              >
                {/* Futuristic corner accents */}
                <div className="absolute top-0 left-0 w-2 h-2 border-l-2 border-t-2 border-primary/50 rounded-tl" />
                <div className="absolute top-0 right-0 w-2 h-2 border-r-2 border-t-2 border-primary/50 rounded-tr" />
                <div className="absolute bottom-0 left-0 w-2 h-2 border-l-2 border-b-2 border-primary/50 rounded-bl" />
                <div className="absolute bottom-0 right-0 w-2 h-2 border-r-2 border-b-2 border-primary/50 rounded-br" />
                
                <div className="flex items-center gap-2 mb-2">
                  <img src={crypto.image} alt={crypto.name} className="w-6 h-6 rounded-full" />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-foreground text-sm truncate">
                      {crypto.symbol.toUpperCase()}
                    </p>
                  </div>
                  <div className={`flex items-center gap-0.5 ${isPositive ? "text-green-500" : "text-red-500"}`}>
                    {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    <span className="text-xs font-medium">
                      {crypto.price_change_percentage_24h?.toFixed(1)}%
                    </span>
                  </div>
                </div>
                
                <p className="text-lg font-bold text-foreground mb-2">
                  ${crypto.current_price.toLocaleString(undefined, { 
                    minimumFractionDigits: crypto.current_price < 1 ? 4 : 2,
                    maximumFractionDigits: crypto.current_price < 1 ? 6 : 2
                  })}
                </p>
                
                <MiniCandleChart data={candleData} isPositive={isPositive} />
                
                <div className="flex justify-between text-[10px] text-muted-foreground mt-2">
                  <span>H: ${crypto.high_24h?.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                  <span>L: ${crypto.low_24h?.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                </div>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
