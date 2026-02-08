import { useState, useEffect, useRef, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useFinnhubWebSocket } from '@/hooks/useFinnhubWebSocket';
import { usePriceAlerts } from '@/hooks/usePriceAlerts';
import { useNotificationSound } from '@/hooks/useNotificationSound';
import { AssetLogo } from '@/components/trading/AssetLogos';
import { AssetTicker } from '@/components/trading/AssetTicker';
import { VoucherRedemption } from '@/components/trading/VoucherRedemption';
import { 
  ArrowUp, 
  ArrowDown, 
  Wifi, 
  WifiOff, 
  Minus, 
  Plus, 
  TrendingUp, 
  TrendingDown,
  ChevronDown,
  X,
  History,
  Clock,
  DollarSign,
  Wallet,
} from 'lucide-react';
import { 
  createChart, 
  ColorType, 
  IChartApi, 
  ISeriesApi, 
  LineData, 
  Time,
  CandlestickData,
  CandlestickSeries
} from 'lightweight-charts';

interface Asset {
  symbol: string;
  name: string;
  price: number;
  change: number;
  payout: number;
  category: 'forex' | 'crypto' | 'commodities' | 'stocks' | 'indices';
}

interface ActiveTrade {
  id: string;
  direction: 'up' | 'down';
  amount: number;
  entryPrice: number;
  expiresAt: Date;
  asset: string;
  payout: number;
}

type AssetCategory = 'all' | 'forex' | 'crypto' | 'commodities' | 'stocks' | 'indices';

const ASSETS: Asset[] = [
  // Forex Major Pairs
  { symbol: 'EUR/USD', name: 'Euro / US Dollar', price: 1.0925, change: 0.12, payout: 92, category: 'forex' },
  { symbol: 'GBP/USD', name: 'British Pound / US Dollar', price: 1.2687, change: -0.08, payout: 90, category: 'forex' },
  { symbol: 'USD/JPY', name: 'US Dollar / Japanese Yen', price: 149.52, change: 0.25, payout: 90, category: 'forex' },
  { symbol: 'AUD/USD', name: 'Australian Dollar / US Dollar', price: 0.6543, change: -0.15, payout: 88, category: 'forex' },
  { symbol: 'USD/CAD', name: 'US Dollar / Canadian Dollar', price: 1.3612, change: 0.05, payout: 88, category: 'forex' },
  { symbol: 'USD/CHF', name: 'US Dollar / Swiss Franc', price: 0.8834, change: 0.08, payout: 88, category: 'forex' },
  { symbol: 'NZD/USD', name: 'New Zealand Dollar / US Dollar', price: 0.6125, change: -0.12, payout: 85, category: 'forex' },
  { symbol: 'EUR/GBP', name: 'Euro / British Pound', price: 0.8612, change: 0.02, payout: 88, category: 'forex' },
  { symbol: 'EUR/JPY', name: 'Euro / Japanese Yen', price: 163.25, change: 0.18, payout: 88, category: 'forex' },
  { symbol: 'GBP/JPY', name: 'British Pound / Japanese Yen', price: 189.75, change: -0.22, payout: 85, category: 'forex' },
  { symbol: 'AUD/JPY', name: 'Australian Dollar / Japanese Yen', price: 97.85, change: 0.15, payout: 85, category: 'forex' },
  { symbol: 'EUR/CHF', name: 'Euro / Swiss Franc', price: 0.9645, change: 0.05, payout: 85, category: 'forex' },
  { symbol: 'GBP/CHF', name: 'British Pound / Swiss Franc', price: 1.1205, change: -0.08, payout: 85, category: 'forex' },
  { symbol: 'CAD/JPY', name: 'Canadian Dollar / Japanese Yen', price: 109.85, change: 0.12, payout: 85, category: 'forex' },
  { symbol: 'CHF/JPY', name: 'Swiss Franc / Japanese Yen', price: 169.25, change: 0.08, payout: 85, category: 'forex' },
  // Major Cryptocurrencies
  { symbol: 'BTC/USD', name: 'Bitcoin', price: 43250.50, change: 2.35, payout: 92, category: 'crypto' },
  { symbol: 'ETH/USD', name: 'Ethereum', price: 2285.75, change: 1.82, payout: 90, category: 'crypto' },
  { symbol: 'XRP/USD', name: 'Ripple', price: 0.5125, change: -0.45, payout: 90, category: 'crypto' },
  { symbol: 'LTC/USD', name: 'Litecoin', price: 72.35, change: 0.92, payout: 90, category: 'crypto' },
  { symbol: 'ADA/USD', name: 'Cardano', price: 0.4825, change: 1.25, payout: 88, category: 'crypto' },
  { symbol: 'DOT/USD', name: 'Polkadot', price: 6.85, change: -0.78, payout: 88, category: 'crypto' },
  { symbol: 'DOGE/USD', name: 'Dogecoin', price: 0.0825, change: 3.45, payout: 88, category: 'crypto' },
  { symbol: 'SOL/USD', name: 'Solana', price: 98.75, change: 4.12, payout: 90, category: 'crypto' },
  { symbol: 'AVAX/USD', name: 'Avalanche', price: 35.25, change: 2.15, payout: 88, category: 'crypto' },
  { symbol: 'MATIC/USD', name: 'Polygon', price: 0.8125, change: 1.45, payout: 88, category: 'crypto' },
  { symbol: 'LINK/USD', name: 'Chainlink', price: 14.75, change: 0.85, payout: 88, category: 'crypto' },
  { symbol: 'UNI/USD', name: 'Uniswap', price: 6.25, change: -0.35, payout: 85, category: 'crypto' },
  { symbol: 'ATOM/USD', name: 'Cosmos', price: 9.15, change: 1.12, payout: 85, category: 'crypto' },
  { symbol: 'XLM/USD', name: 'Stellar', price: 0.1125, change: 0.55, payout: 85, category: 'crypto' },
  { symbol: 'ALGO/USD', name: 'Algorand', price: 0.1785, change: 0.92, payout: 85, category: 'crypto' },
  { symbol: 'NEAR/USD', name: 'NEAR Protocol', price: 3.85, change: 2.25, payout: 85, category: 'crypto' },
  { symbol: 'FTM/USD', name: 'Fantom', price: 0.4125, change: 1.85, payout: 85, category: 'crypto' },
  { symbol: 'SAND/USD', name: 'The Sandbox', price: 0.4525, change: -1.25, payout: 85, category: 'crypto' },
  { symbol: 'MANA/USD', name: 'Decentraland', price: 0.4125, change: 0.65, payout: 85, category: 'crypto' },
  { symbol: 'APE/USD', name: 'ApeCoin', price: 1.4525, change: -0.85, payout: 85, category: 'crypto' },
  { symbol: 'SHIB/USD', name: 'Shiba Inu', price: 0.00000912, change: 2.45, payout: 85, category: 'crypto' },
  { symbol: 'TRX/USD', name: 'TRON', price: 0.1025, change: 0.35, payout: 85, category: 'crypto' },
  { symbol: 'EOS/USD', name: 'EOS', price: 0.7525, change: -0.55, payout: 85, category: 'crypto' },
  { symbol: 'XMR/USD', name: 'Monero', price: 152.75, change: 1.15, payout: 85, category: 'crypto' },
  { symbol: 'ZEC/USD', name: 'Zcash', price: 28.45, change: 0.75, payout: 85, category: 'crypto' },
  // Commodities
  { symbol: 'XAU/USD', name: 'Gold', price: 2025.30, change: 0.45, payout: 85, category: 'commodities' },
  { symbol: 'XAG/USD', name: 'Silver', price: 23.45, change: -0.32, payout: 82, category: 'commodities' },
  { symbol: 'XPT/USD', name: 'Platinum', price: 915.50, change: 0.28, payout: 82, category: 'commodities' },
  { symbol: 'OIL/USD', name: 'Crude Oil', price: 78.25, change: 1.15, payout: 82, category: 'commodities' },
  { symbol: 'NAT.GAS', name: 'Natural Gas', price: 2.85, change: -2.35, payout: 80, category: 'commodities' },
  // Stocks
  { symbol: 'AAPL', name: 'Apple Inc.', price: 182.52, change: 0.85, payout: 80, category: 'stocks' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', price: 141.25, change: 1.25, payout: 80, category: 'stocks' },
  { symbol: 'MSFT', name: 'Microsoft Corp.', price: 378.45, change: 0.55, payout: 80, category: 'stocks' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', price: 178.75, change: 1.45, payout: 80, category: 'stocks' },
  { symbol: 'TSLA', name: 'Tesla Inc.', price: 248.25, change: 2.85, payout: 82, category: 'stocks' },
  { symbol: 'META', name: 'Meta Platforms', price: 485.25, change: 1.15, payout: 80, category: 'stocks' },
  { symbol: 'NVDA', name: 'NVIDIA Corp.', price: 725.50, change: 3.25, payout: 82, category: 'stocks' },
  { symbol: 'NFLX', name: 'Netflix Inc.', price: 485.75, change: 0.95, payout: 80, category: 'stocks' },
  // Indices
  { symbol: 'US500', name: 'S&P 500', price: 4925.50, change: 0.45, payout: 78, category: 'indices' },
  { symbol: 'US100', name: 'NASDAQ 100', price: 17525.25, change: 0.85, payout: 78, category: 'indices' },
  { symbol: 'US30', name: 'Dow Jones 30', price: 38525.75, change: 0.25, payout: 78, category: 'indices' },
];

const DURATIONS = [
  { value: 5, label: '5s' },
  { value: 10, label: '10s' },
  { value: 15, label: '15s' },
  { value: 30, label: '30s' },
  { value: 60, label: '1m' },
  { value: 120, label: '2m' },
  { value: 300, label: '5m' },
  { value: 600, label: '10m' },
  { value: 900, label: '15m' },
];

export default function BinaryTrading() {
  const { profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  
  const [selectedAsset, setSelectedAsset] = useState<Asset>(ASSETS[0]);
  const [currentPrice, setCurrentPrice] = useState(ASSETS[0].price);
  const [priceChange, setPriceChange] = useState(0);
  const [amount, setAmount] = useState(50);
  const [duration, setDuration] = useState(60);
  const [activeTrades, setActiveTrades] = useState<ActiveTrade[]>([]);
  const [showAssetSelector, setShowAssetSelector] = useState(false);
  const [showTradeHistory, setShowTradeHistory] = useState(false);
  const [tradeHistory, setTradeHistory] = useState<any[]>([]);
  const [assetCategory, setAssetCategory] = useState<AssetCategory>('all');
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [pendingTrade, setPendingTrade] = useState(false);
  
  const filteredAssets = assetCategory === 'all' 
    ? ASSETS 
    : ASSETS.filter(a => a.category === assetCategory);
  
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const priceIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastCandleRef = useRef<CandlestickData | null>(null);

  const { processPriceUpdate } = usePriceAlerts();
  const { playWinSound, playLoseSound } = useNotificationSound();

  const { isConnected, prices, error: wsError } = useFinnhubWebSocket({
    symbols: ASSETS.map(a => a.symbol),
    onPriceUpdate: (tick) => {
      if (tick.symbol === selectedAsset.symbol) {
        setCurrentPrice(tick.price);
        setUsingLiveData(true);
        processPriceUpdate({ symbol: tick.symbol, price: tick.price });
        
        const now = Math.floor(Date.now() / 1000) as Time;
        
        if (lastCandleRef.current && lastCandleRef.current.time === now) {
          lastCandleRef.current = {
            ...lastCandleRef.current,
            high: Math.max(lastCandleRef.current.high, tick.price),
            low: Math.min(lastCandleRef.current.low, tick.price),
            close: tick.price
          };
        } else {
          lastCandleRef.current = {
            time: now,
            open: tick.price,
            high: tick.price,
            low: tick.price,
            close: tick.price
          };
        }
        if (seriesRef.current) {
          try { seriesRef.current.update(lastCandleRef.current); } catch (e) {}
        }
      }
    },
    onConnectionChange: (connected) => {
      if (!connected) setUsingLiveData(false);
    }
  });

  const generateInitialCandleData = useCallback((basePrice: number): CandlestickData[] => {
    const data: CandlestickData[] = [];
    const now = Math.floor(Date.now() / 1000);
    let lastClose = basePrice;
    for (let i = 100; i >= 0; i--) {
      const time = (now - i * 60) as Time;
      const volatility = basePrice * 0.002;
      const open = lastClose;
      const change = (Math.random() - 0.5) * volatility;
      const close = open + change;
      const high = Math.max(open, close) + Math.random() * volatility * 0.5;
      const low = Math.min(open, close) - Math.random() * volatility * 0.5;
      lastClose = close;
      data.push({ time, open, high, low, close });
    }
    return data;
  }, []);

  // Initialize candlestick chart
  useEffect(() => {
    if (!chartContainerRef.current) return;

    let isMounted = true;
    let localChart: IChartApi | null = null;

    if (chartRef.current) {
      try { chartRef.current.remove(); } catch (e) {}
      chartRef.current = null;
      seriesRef.current = null;
    }

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#0e1525' },
        textColor: 'rgba(255, 255, 255, 0.5)',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.04)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.04)' },
      },
      crosshair: {
        mode: 0,
        vertLine: { color: 'rgba(255, 255, 255, 0.3)', width: 1, style: 3, labelBackgroundColor: '#2962FF' },
        horzLine: { color: 'rgba(255, 255, 255, 0.3)', width: 1, style: 3, labelBackgroundColor: '#2962FF' },
      },
      rightPriceScale: {
        borderColor: 'rgba(255, 255, 255, 0.06)',
        scaleMargins: { top: 0.05, bottom: 0.15 },
      },
      timeScale: {
        borderColor: 'rgba(255, 255, 255, 0.06)',
        timeVisible: true,
        secondsVisible: true,
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
    });

    localChart = chart;
    chartRef.current = chart;

    const candleSeries = chart.addSeries(CandlestickSeries);
    (candleSeries as any).applyOptions({
      upColor: '#22c55e',
      downColor: '#ef4444',
      borderUpColor: '#22c55e',
      borderDownColor: '#ef4444',
      wickUpColor: '#22c55e',
      wickDownColor: '#ef4444',
    });
    seriesRef.current = candleSeries;
    const initialData = generateInitialCandleData(selectedAsset.price);
    candleSeries.setData(initialData);
    if (initialData.length > 0) lastCandleRef.current = initialData[initialData.length - 1];

    chart.timeScale().fitContent();

    const handleResize = () => {
      if (chartContainerRef.current && isMounted && localChart) {
        try {
          localChart.applyOptions({ 
            width: chartContainerRef.current.clientWidth,
            height: chartContainerRef.current.clientHeight
          });
        } catch (e) {}
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    return () => {
      isMounted = false;
      window.removeEventListener('resize', handleResize);
      if (localChart) { try { localChart.remove(); } catch (e) {} }
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [selectedAsset.price, generateInitialCandleData]);

  // Simulated price updates (candlestick only)
  useEffect(() => {
    if (usingLiveData) {
      if (priceIntervalRef.current) clearInterval(priceIntervalRef.current);
      return;
    }

    let lastPrice = selectedAsset.price;

    priceIntervalRef.current = setInterval(() => {
      const change = (Math.random() - 0.5) * 0.0005 * lastPrice;
      lastPrice = lastPrice + change;
      const now = Math.floor(Date.now() / 1000) as Time;
      
      if (lastCandleRef.current && Math.floor(Number(lastCandleRef.current.time)) === Math.floor(now as number)) {
        lastCandleRef.current = {
          ...lastCandleRef.current,
          high: Math.max(lastCandleRef.current.high, lastPrice),
          low: Math.min(lastCandleRef.current.low, lastPrice),
          close: lastPrice
        };
      } else {
        lastCandleRef.current = { time: now, open: lastPrice, high: lastPrice, low: lastPrice, close: lastPrice };
      }
      if (seriesRef.current) {
        try { seriesRef.current.update(lastCandleRef.current); } catch (e) {}
      }

      setCurrentPrice(lastPrice);
      setPriceChange(((lastPrice - selectedAsset.price) / selectedAsset.price) * 100);
    }, 1000);

    return () => {
      if (priceIntervalRef.current) clearInterval(priceIntervalRef.current);
    };
  }, [selectedAsset, usingLiveData]);

  // Settle trades
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveTrades(prev => {
        const now = new Date();
        const settled: ActiveTrade[] = [];
        const remaining: ActiveTrade[] = [];
        prev.forEach(trade => {
          if (now >= trade.expiresAt) settled.push(trade);
          else remaining.push(trade);
        });
        settled.forEach(trade => settleTrade(trade));
        return remaining;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [currentPrice]);

  const settleTrade = async (trade: ActiveTrade) => {
    const won = trade.direction === 'up' 
      ? currentPrice > trade.entryPrice 
      : currentPrice < trade.entryPrice;
    const profitAmount = won ? trade.amount * (trade.payout / 100) : 0;
    
    if (won) playWinSound();
    else playLoseSound();
    
    if (won) {
      const newBalance = (profile?.balance || 0) + trade.amount + profitAmount;
      await supabase.from('profiles').update({ balance: newBalance }).eq('id', profile?.id);
      await supabase.from('transactions').insert({
        user_id: profile?.id,
        type: 'trade_profit' as any,
        amount: trade.amount + profitAmount,
        status: 'approved',
        admin_note: `Binary trade WIN: ${trade.asset} ${trade.direction.toUpperCase()} - Entry: ${trade.entryPrice.toFixed(4)}, Exit: ${currentPrice.toFixed(4)}, Profit: $${profitAmount.toFixed(2)}`
      });
    }

    await supabase.from('binary_trades').update({
      exit_price: currentPrice,
      status: won ? 'won' : 'lost',
      profit_amount: won ? profitAmount : -trade.amount,
      settled_at: new Date().toISOString()
    }).eq('id', trade.id);

    refreshProfile();
    toast({
      title: won ? '🎉 Trade Won!' : '📉 Trade Lost',
      description: won 
        ? `+$${profitAmount.toFixed(2)} profit on ${trade.asset}` 
        : `Lost $${trade.amount.toFixed(2)} on ${trade.asset}`,
      variant: won ? 'default' : 'destructive'
    });
  };

  const placeTrade = async (direction: 'up' | 'down') => {
    if (!profile) {
      toast({ title: 'Error', description: 'Please log in to trade', variant: 'destructive' });
      return;
    }
    if ((profile as any).balance_locked) {
      toast({ title: 'Balance Locked', description: 'Your balance is frozen. Contact support.', variant: 'destructive' });
      return;
    }
    if ((profile.balance || 0) < amount) {
      toast({ title: 'Insufficient Balance', description: 'Please deposit funds to trade', variant: 'destructive' });
      return;
    }

    const expiresAt = new Date(Date.now() + duration * 1000);
    const payout = selectedAsset.payout;
    const newBalance = (profile.balance || 0) - amount;
    await supabase.from('profiles').update({ balance: newBalance }).eq('id', profile.id);

    const { data: tradeData, error } = await supabase.from('binary_trades').insert({
      user_id: profile.id,
      asset_symbol: selectedAsset.symbol,
      asset_name: selectedAsset.name,
      direction,
      amount,
      entry_price: currentPrice,
      duration_seconds: duration,
      payout_rate: payout / 100,
      expires_at: expiresAt.toISOString()
    }).select().single();

    if (error) {
      toast({ title: 'Error', description: 'Failed to place trade', variant: 'destructive' });
      return;
    }

    await supabase.from('transactions').insert({
      user_id: profile.id,
      type: 'trade' as any,
      amount,
      status: 'approved',
      admin_note: `Binary trade: ${selectedAsset.symbol} ${direction.toUpperCase()} for ${duration}s at ${currentPrice.toFixed(4)}`
    });

    setActiveTrades(prev => [...prev, {
      id: tradeData.id,
      direction,
      amount,
      entryPrice: currentPrice,
      expiresAt,
      asset: selectedAsset.symbol,
      payout
    }]);
    refreshProfile();
    toast({
      title: `Trade Placed: ${direction.toUpperCase()}`,
      description: `$${amount} on ${selectedAsset.symbol} for ${DURATIONS.find(d => d.value === duration)?.label}`
    });
  };

  const loadTradeHistory = async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('binary_trades')
      .select('*')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(50);
    setTradeHistory(data || []);
    setShowTradeHistory(true);
  };

  const handleAssetChange = (asset: Asset) => {
    setSelectedAsset(asset);
    setCurrentPrice(asset.price);
    setShowAssetSelector(false);
    setUsingLiveData(false);
  };

  const expectedPayout = amount + amount * (selectedAsset.payout / 100);
  const expectedProfit = amount * (selectedAsset.payout / 100);
  const balance = profile?.balance || 0;

  const currentTime = new Date();
  const timeString = currentTime.toLocaleTimeString('en-US', { hour12: false });

  return (
    <DashboardLayout>
      <div className="h-[calc(100vh-5rem)] flex flex-col -m-4 md:-m-6 lg:-m-8" style={{ background: '#0e1525' }}>
        {/* Scrolling Asset Ticker */}
        <AssetTicker />
        
        {/* Top info bar: Asset selector + price + connection */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
          <button
            onClick={() => setShowAssetSelector(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-white/5 transition-colors"
          >
            <AssetLogo symbol={selectedAsset.symbol} className="w-6 h-6" />
            <span className="font-bold text-sm text-white">{selectedAsset.symbol} (OTC)</span>
            <span className="text-green-400 text-xs font-bold">+{selectedAsset.payout}%</span>
            <ChevronDown className="h-3 w-3 text-white/40" />
          </button>

          <div className="flex items-center gap-3">
            {/* Expiration time */}
            <div className="text-xs text-white/50">
              Expiration time: <span className="text-white/80 font-mono">{timeString}</span>
            </div>
            {/* Connection status */}
            <div className="flex items-center gap-1 text-xs">
              {isConnected && usingLiveData ? (
                <><span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" /><span className="text-green-400">Live</span></>
              ) : (
                <><span className="w-2 h-2 rounded-full bg-yellow-500" /><span className="text-yellow-400">Sim</span></>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 flex flex-col lg:flex-row min-h-0">
          {/* ===== Chart Area ===== */}
          <div className="flex-1 relative min-w-0 min-h-0">
            {/* Active Trades Overlay */}
            {activeTrades.map(trade => (
              <ActiveTradeOverlay key={trade.id} trade={trade} currentPrice={currentPrice} />
            ))}

            {/* Live price badge on chart */}
            <div className="absolute top-3 right-14 z-10">
              <div className={`px-3 py-1 rounded text-sm font-bold font-mono ${
                priceChange >= 0 ? 'bg-blue-600 text-white' : 'bg-red-600 text-white'
              }`}>
                {currentPrice.toFixed(selectedAsset.symbol.includes('JPY') || currentPrice > 100 ? 2 : selectedAsset.symbol.includes('SHIB') ? 8 : 5)}
              </div>
            </div>

            <div ref={chartContainerRef} className="w-full h-full" />
          </div>

          {/* ===== Bottom Trading Panel (PocketOption style) ===== */}
          <div className="lg:hidden border-t border-white/10 p-3" style={{ background: '#131c31' }}>
            <TradingControls
              amount={amount}
              setAmount={setAmount}
              duration={duration}
              setDuration={setDuration}
              balance={balance}
              expectedPayout={expectedPayout}
              expectedProfit={expectedProfit}
              payout={selectedAsset.payout}
              placeTrade={placeTrade}
              loadTradeHistory={loadTradeHistory}
              pendingTrade={pendingTrade}
              setPendingTrade={setPendingTrade}
              timeString={timeString}
            />
          </div>

          {/* ===== Right Trading Panel (Desktop) ===== */}
          <div className="hidden lg:flex w-[320px] flex-col border-l border-white/10" style={{ background: '#131c31' }}>
            {/* Balance */}
            <div className="px-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-blue-400" />
                <span className="text-xs text-white/50 uppercase tracking-wider">Balance</span>
              </div>
              <p className="text-xl font-bold font-mono text-white mt-1">
                ${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <VoucherRedemption />
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
              <TradingControls
                amount={amount}
                setAmount={setAmount}
                duration={duration}
                setDuration={setDuration}
                balance={balance}
                expectedPayout={expectedPayout}
                expectedProfit={expectedProfit}
                payout={selectedAsset.payout}
                placeTrade={placeTrade}
                loadTradeHistory={loadTradeHistory}
                pendingTrade={pendingTrade}
                setPendingTrade={setPendingTrade}
                timeString={timeString}
              />
            </div>
          </div>
        </div>

        {/* ===== Asset Selector Modal ===== */}
        {showAssetSelector && (
          <div className="fixed inset-0 z-50 backdrop-blur-lg" style={{ background: 'rgba(14, 21, 37, 0.97)' }}>
            <div className="flex items-center justify-between p-4 border-b border-white/10">
              <h2 className="text-lg font-bold text-white">Select Asset</h2>
              <Button variant="ghost" size="icon" onClick={() => setShowAssetSelector(false)} className="text-white hover:bg-white/10">
                <X className="h-5 w-5" />
              </Button>
            </div>
            
            <div className="px-4 pt-4">
              <Tabs value={assetCategory} onValueChange={(v) => setAssetCategory(v as AssetCategory)}>
                <TabsList className="grid w-full grid-cols-6 h-auto bg-white/5">
                  <TabsTrigger value="all" className="text-xs py-1.5 text-white/60 data-[state=active]:bg-blue-600 data-[state=active]:text-white">All</TabsTrigger>
                  <TabsTrigger value="forex" className="text-xs py-1.5 text-white/60 data-[state=active]:bg-blue-600 data-[state=active]:text-white">Forex</TabsTrigger>
                  <TabsTrigger value="crypto" className="text-xs py-1.5 text-white/60 data-[state=active]:bg-blue-600 data-[state=active]:text-white">Crypto</TabsTrigger>
                  <TabsTrigger value="commodities" className="text-xs py-1.5 text-white/60 data-[state=active]:bg-blue-600 data-[state=active]:text-white">Commo.</TabsTrigger>
                  <TabsTrigger value="stocks" className="text-xs py-1.5 text-white/60 data-[state=active]:bg-blue-600 data-[state=active]:text-white">Stocks</TabsTrigger>
                  <TabsTrigger value="indices" className="text-xs py-1.5 text-white/60 data-[state=active]:bg-blue-600 data-[state=active]:text-white">Indices</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            
            <div className="p-4 space-y-1 max-h-[calc(100vh-160px)] overflow-y-auto">
              {filteredAssets.map(asset => (
                <button
                  key={asset.symbol}
                  onClick={() => handleAssetChange(asset)}
                  className={`w-full p-3 rounded-lg flex items-center justify-between transition-all ${
                    selectedAsset.symbol === asset.symbol 
                      ? 'bg-blue-600/20 border border-blue-500/40' 
                      : 'hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <AssetLogo symbol={asset.symbol} className="w-8 h-8" />
                    <div className="text-left">
                      <div className="font-semibold text-sm text-white">{asset.symbol}</div>
                      <div className="text-[11px] text-white/40">{asset.name}</div>
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-2">
                    <span className={`text-xs font-medium ${asset.change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {asset.change >= 0 ? '+' : ''}{asset.change}%
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-500/15 text-green-400 font-bold">
                      {asset.payout}%
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ===== Trade History Modal ===== */}
        {showTradeHistory && (
          <div className="fixed inset-0 z-50 backdrop-blur-lg" style={{ background: 'rgba(14, 21, 37, 0.97)' }}>
            <div className="flex items-center justify-between p-4 border-b border-white/10">
              <h2 className="text-lg font-bold text-white">Trade History</h2>
              <Button variant="ghost" size="icon" onClick={() => setShowTradeHistory(false)} className="text-white hover:bg-white/10">
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="p-4 space-y-2 max-h-[calc(100vh-80px)] overflow-y-auto">
              {tradeHistory.length === 0 ? (
                <div className="text-center py-12 text-white/40">
                  <History className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No trades yet</p>
                </div>
              ) : (
                tradeHistory.map(trade => (
                  <div
                    key={trade.id}
                    className={`p-3 rounded-lg ${
                      trade.status === 'won' ? 'bg-green-500/10 border border-green-500/30' :
                      trade.status === 'lost' ? 'bg-red-500/10 border border-red-500/30' :
                      'bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center ${
                          trade.direction === 'up' ? 'bg-green-500/20' : 'bg-red-500/20'
                        }`}>
                          {trade.direction === 'up' ? (
                            <ArrowUp className="h-4 w-4 text-green-400" />
                          ) : (
                            <ArrowDown className="h-4 w-4 text-red-400" />
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-sm text-white">{trade.asset_symbol}</div>
                          <div className="text-[11px] text-white/40">
                            {new Date(trade.created_at).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`font-bold text-sm ${
                          trade.status === 'won' ? 'text-green-400' :
                          trade.status === 'lost' ? 'text-red-400' :
                          'text-white'
                        }`}>
                          {trade.status === 'won' ? '+' : trade.status === 'lost' ? '-' : ''}
                          ${trade.status === 'won' 
                            ? (trade.amount * trade.payout_rate).toFixed(2)
                            : trade.amount.toFixed(2)
                          }
                        </div>
                        <span className={`text-[10px] font-bold uppercase ${
                          trade.status === 'won' ? 'text-green-400' : trade.status === 'lost' ? 'text-red-400' : 'text-white/50'
                        }`}>
                          {trade.status}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

// ===== Trading Controls Component =====
interface TradingControlsProps {
  amount: number;
  setAmount: (v: number) => void;
  duration: number;
  setDuration: (v: number) => void;
  balance: number;
  expectedPayout: number;
  expectedProfit: number;
  payout: number;
  placeTrade: (direction: 'up' | 'down') => void;
  loadTradeHistory: () => void;
  pendingTrade: boolean;
  setPendingTrade: (v: boolean) => void;
  timeString: string;
}

function TradingControls({
  amount,
  setAmount,
  duration,
  setDuration,
  balance,
  expectedPayout,
  expectedProfit,
  payout,
  placeTrade,
  loadTradeHistory,
  pendingTrade,
  setPendingTrade,
  timeString,
}: TradingControlsProps) {
  return (
    <div className="space-y-3">
      {/* Timer & Amount row */}
      <div className="grid grid-cols-2 gap-2">
        {/* Timer */}
        <div className="border border-white/10 rounded-lg p-2">
          <label className="text-[10px] text-white/40 uppercase tracking-wider">Timer</label>
          <div className="flex items-center gap-1 mt-1">
            <select
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full bg-transparent text-white text-sm font-bold font-mono border-0 outline-none cursor-pointer"
            >
              {DURATIONS.map(d => (
                <option key={d.value} value={d.value} className="bg-[#131c31] text-white">
                  {d.value < 60 ? `00:00:${d.value.toString().padStart(2, '0')}` : 
                   d.value < 3600 ? `00:${Math.floor(d.value/60).toString().padStart(2, '0')}:00` : d.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Investment Amount */}
        <div className="border border-white/10 rounded-lg p-2">
          <label className="text-[10px] text-white/40 uppercase tracking-wider">Investment</label>
          <div className="flex items-center gap-1 mt-1">
            <button
              onClick={() => setAmount(Math.max(1, amount - 10))}
              className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
            >
              <Minus className="h-3 w-3" />
            </button>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(Math.max(1, parseInt(e.target.value) || 1))}
              className="flex-1 bg-transparent text-white text-sm font-bold font-mono text-center border-0 outline-none min-w-0"
            />
            <span className="text-white/40 text-sm">$</span>
            <button
              onClick={() => setAmount(amount + 10)}
              className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
          {/* Quick switch */}
          <div className="flex gap-1 mt-1.5">
            {[50, 100, 250, 500].map(a => (
              <button
                key={a}
                onClick={() => setAmount(a)}
                className={`flex-1 text-[10px] py-0.5 rounded transition-colors ${
                  amount === a ? 'bg-blue-600 text-white' : 'bg-white/5 text-white/40 hover:bg-white/10'
                }`}
              >
                ${a}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Payout info */}
      <div className="flex items-center justify-between text-xs border border-white/10 rounded-lg px-3 py-2">
        <div className="flex items-center gap-4">
          <span className="text-white/40">Payout: <span className="text-white font-mono">${expectedPayout.toFixed(2)}</span></span>
          <span className="text-green-400 font-bold">+{payout}%</span>
        </div>
        <span className="text-white/40">Profit: <span className="text-green-400 font-bold">+${expectedProfit.toFixed(2)}</span></span>
      </div>

      {/* PENDING TRADE toggle */}
      <div className="flex items-center justify-between text-xs">
        <span className="text-blue-400 font-bold uppercase tracking-wider">Pending Trade</span>
        <button
          onClick={() => setPendingTrade(!pendingTrade)}
          className={`w-10 h-5 rounded-full transition-colors relative ${pendingTrade ? 'bg-blue-600' : 'bg-white/20'}`}
        >
          <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${pendingTrade ? 'left-5' : 'left-0.5'}`} />
        </button>
      </div>

      {/* Trade buttons - PocketOption style (HIGHER / LOWER) */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => placeTrade('up')}
          disabled={balance < amount}
          className="relative h-14 rounded-lg font-bold text-white text-base flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-40 overflow-hidden group"
          style={{ background: 'linear-gradient(135deg, #22c55e, #16a34a)' }}
        >
          <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
          <TrendingUp className="h-5 w-5" />
          HIGHER
          <ArrowUp className="h-4 w-4" />
        </button>
        
        <button
          onClick={() => placeTrade('down')}
          disabled={balance < amount}
          className="relative h-14 rounded-lg font-bold text-white text-base flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-40 overflow-hidden group"
          style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}
        >
          <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
          <TrendingDown className="h-5 w-5" />
          LOWER
          <ArrowDown className="h-4 w-4" />
        </button>
      </div>

      {/* History button */}
      <button
        onClick={loadTradeHistory}
        className="w-full flex items-center justify-center gap-2 py-2 text-xs text-white/40 hover:text-white/70 transition-colors"
      >
        <History className="h-3.5 w-3.5" />
        Trade History
      </button>
    </div>
  );
}

// ===== Active Trade Overlay Component =====
function ActiveTradeOverlay({ trade, currentPrice }: { trade: ActiveTrade; currentPrice: number }) {
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      const remaining = Math.max(0, (trade.expiresAt.getTime() - Date.now()) / 1000);
      setTimeLeft(remaining);
    }, 100);
    return () => clearInterval(interval);
  }, [trade.expiresAt]);

  const isWinning = trade.direction === 'up' 
    ? currentPrice > trade.entryPrice 
    : currentPrice < trade.entryPrice;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="absolute left-3 top-3 z-10 rounded-lg p-2.5 border shadow-xl" style={{ background: 'rgba(14, 21, 37, 0.92)', borderColor: 'rgba(255,255,255,0.1)' }}>
      <div className="flex items-center gap-2">
        <div className={`w-7 h-7 rounded-full flex items-center justify-center ${
          trade.direction === 'up' ? 'bg-green-500/20' : 'bg-red-500/20'
        }`}>
          {trade.direction === 'up' ? (
            <ArrowUp className={`h-3.5 w-3.5 ${isWinning ? 'text-green-400' : 'text-red-400'}`} />
          ) : (
            <ArrowDown className={`h-3.5 w-3.5 ${isWinning ? 'text-green-400' : 'text-red-400'}`} />
          )}
        </div>
        <div>
          <div className="text-[10px] text-white/40">{trade.asset} · ${trade.amount}</div>
          <div className={`text-sm font-bold font-mono ${isWinning ? 'text-green-400' : 'text-red-400'}`}>
            {formatTime(timeLeft)}
          </div>
        </div>
        <div className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
          isWinning ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
        }`}>
          {isWinning ? `+$${(trade.amount * trade.payout / 100).toFixed(0)}` : `-$${trade.amount}`}
        </div>
      </div>
    </div>
  );
}
