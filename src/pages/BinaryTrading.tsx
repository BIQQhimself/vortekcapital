import { useState, useEffect, useRef, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useFinnhubWebSocket } from '@/hooks/useFinnhubWebSocket';
import { usePriceAlerts } from '@/hooks/usePriceAlerts';
import { useNotificationSound } from '@/hooks/useNotificationSound';
import { AssetLogo } from '@/components/trading/AssetLogos';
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
  BarChart3,
  LineChart,
  CandlestickChart,
  Clock,
  DollarSign,
  Wallet,
  Timer
} from 'lucide-react';
import { 
  createChart, 
  ColorType, 
  IChartApi, 
  ISeriesApi, 
  LineData, 
  Time,
  CandlestickData,
  AreaSeries,
  LineSeries,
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

type ChartType = 'area' | 'line' | 'candlestick';
type AssetCategory = 'all' | 'forex' | 'crypto' | 'commodities' | 'stocks' | 'indices';

const ASSETS: Asset[] = [
  // Forex Major Pairs
  { symbol: 'EUR/USD', name: 'Euro / US Dollar', price: 1.0925, change: 0.12, payout: 85, category: 'forex' },
  { symbol: 'GBP/USD', name: 'British Pound / US Dollar', price: 1.2687, change: -0.08, payout: 85, category: 'forex' },
  { symbol: 'USD/JPY', name: 'US Dollar / Japanese Yen', price: 149.52, change: 0.25, payout: 85, category: 'forex' },
  { symbol: 'AUD/USD', name: 'Australian Dollar / US Dollar', price: 0.6543, change: -0.15, payout: 85, category: 'forex' },
  { symbol: 'USD/CAD', name: 'US Dollar / Canadian Dollar', price: 1.3612, change: 0.05, payout: 85, category: 'forex' },
  { symbol: 'USD/CHF', name: 'US Dollar / Swiss Franc', price: 0.8834, change: 0.08, payout: 85, category: 'forex' },
  { symbol: 'NZD/USD', name: 'New Zealand Dollar / US Dollar', price: 0.6125, change: -0.12, payout: 85, category: 'forex' },
  { symbol: 'EUR/GBP', name: 'Euro / British Pound', price: 0.8612, change: 0.02, payout: 85, category: 'forex' },
  { symbol: 'EUR/JPY', name: 'Euro / Japanese Yen', price: 163.25, change: 0.18, payout: 85, category: 'forex' },
  { symbol: 'GBP/JPY', name: 'British Pound / Japanese Yen', price: 189.75, change: -0.22, payout: 85, category: 'forex' },
  { symbol: 'AUD/JPY', name: 'Australian Dollar / Japanese Yen', price: 97.85, change: 0.15, payout: 85, category: 'forex' },
  { symbol: 'EUR/CHF', name: 'Euro / Swiss Franc', price: 0.9645, change: 0.05, payout: 85, category: 'forex' },
  { symbol: 'GBP/CHF', name: 'British Pound / Swiss Franc', price: 1.1205, change: -0.08, payout: 85, category: 'forex' },
  { symbol: 'CAD/JPY', name: 'Canadian Dollar / Japanese Yen', price: 109.85, change: 0.12, payout: 85, category: 'forex' },
  { symbol: 'CHF/JPY', name: 'Swiss Franc / Japanese Yen', price: 169.25, change: 0.08, payout: 85, category: 'forex' },
  
  // Major Cryptocurrencies
  { symbol: 'BTC/USD', name: 'Bitcoin', price: 43250.50, change: 2.35, payout: 90, category: 'crypto' },
  { symbol: 'ETH/USD', name: 'Ethereum', price: 2285.75, change: 1.82, payout: 90, category: 'crypto' },
  { symbol: 'XRP/USD', name: 'Ripple', price: 0.5125, change: -0.45, payout: 90, category: 'crypto' },
  { symbol: 'LTC/USD', name: 'Litecoin', price: 72.35, change: 0.92, payout: 90, category: 'crypto' },
  { symbol: 'ADA/USD', name: 'Cardano', price: 0.4825, change: 1.25, payout: 90, category: 'crypto' },
  { symbol: 'DOT/USD', name: 'Polkadot', price: 6.85, change: -0.78, payout: 90, category: 'crypto' },
  { symbol: 'DOGE/USD', name: 'Dogecoin', price: 0.0825, change: 3.45, payout: 90, category: 'crypto' },
  { symbol: 'SOL/USD', name: 'Solana', price: 98.75, change: 4.12, payout: 90, category: 'crypto' },
  { symbol: 'AVAX/USD', name: 'Avalanche', price: 35.25, change: 2.15, payout: 90, category: 'crypto' },
  { symbol: 'MATIC/USD', name: 'Polygon', price: 0.8125, change: 1.45, payout: 90, category: 'crypto' },
  { symbol: 'LINK/USD', name: 'Chainlink', price: 14.75, change: 0.85, payout: 90, category: 'crypto' },
  { symbol: 'UNI/USD', name: 'Uniswap', price: 6.25, change: -0.35, payout: 90, category: 'crypto' },
  { symbol: 'ATOM/USD', name: 'Cosmos', price: 9.15, change: 1.12, payout: 90, category: 'crypto' },
  { symbol: 'XLM/USD', name: 'Stellar', price: 0.1125, change: 0.55, payout: 90, category: 'crypto' },
  { symbol: 'ALGO/USD', name: 'Algorand', price: 0.1785, change: 0.92, payout: 90, category: 'crypto' },
  { symbol: 'NEAR/USD', name: 'NEAR Protocol', price: 3.85, change: 2.25, payout: 90, category: 'crypto' },
  { symbol: 'FTM/USD', name: 'Fantom', price: 0.4125, change: 1.85, payout: 90, category: 'crypto' },
  { symbol: 'SAND/USD', name: 'The Sandbox', price: 0.4525, change: -1.25, payout: 90, category: 'crypto' },
  { symbol: 'MANA/USD', name: 'Decentraland', price: 0.4125, change: 0.65, payout: 90, category: 'crypto' },
  { symbol: 'APE/USD', name: 'ApeCoin', price: 1.4525, change: -0.85, payout: 90, category: 'crypto' },
  { symbol: 'SHIB/USD', name: 'Shiba Inu', price: 0.00000912, change: 2.45, payout: 90, category: 'crypto' },
  { symbol: 'TRX/USD', name: 'TRON', price: 0.1025, change: 0.35, payout: 90, category: 'crypto' },
  { symbol: 'EOS/USD', name: 'EOS', price: 0.7525, change: -0.55, payout: 90, category: 'crypto' },
  { symbol: 'XMR/USD', name: 'Monero', price: 152.75, change: 1.15, payout: 90, category: 'crypto' },
  { symbol: 'ZEC/USD', name: 'Zcash', price: 28.45, change: 0.75, payout: 90, category: 'crypto' },
  
  // Commodities
  { symbol: 'XAU/USD', name: 'Gold', price: 2025.30, change: 0.45, payout: 82, category: 'commodities' },
  { symbol: 'XAG/USD', name: 'Silver', price: 23.45, change: -0.32, payout: 82, category: 'commodities' },
  { symbol: 'XPT/USD', name: 'Platinum', price: 915.50, change: 0.28, payout: 82, category: 'commodities' },
  { symbol: 'OIL/USD', name: 'Crude Oil', price: 78.25, change: 1.15, payout: 82, category: 'commodities' },
  { symbol: 'NAT.GAS', name: 'Natural Gas', price: 2.85, change: -2.35, payout: 82, category: 'commodities' },
  
  // Stocks
  { symbol: 'AAPL', name: 'Apple Inc.', price: 182.52, change: 0.85, payout: 80, category: 'stocks' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', price: 141.25, change: 1.25, payout: 80, category: 'stocks' },
  { symbol: 'MSFT', name: 'Microsoft Corp.', price: 378.45, change: 0.55, payout: 80, category: 'stocks' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', price: 178.75, change: 1.45, payout: 80, category: 'stocks' },
  { symbol: 'TSLA', name: 'Tesla Inc.', price: 248.25, change: 2.85, payout: 80, category: 'stocks' },
  { symbol: 'META', name: 'Meta Platforms', price: 485.25, change: 1.15, payout: 80, category: 'stocks' },
  { symbol: 'NVDA', name: 'NVIDIA Corp.', price: 725.50, change: 3.25, payout: 80, category: 'stocks' },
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
  const [amount, setAmount] = useState(100);
  const [duration, setDuration] = useState(60);
  const [activeTrades, setActiveTrades] = useState<ActiveTrade[]>([]);
  const [showAssetSelector, setShowAssetSelector] = useState(false);
  const [showTradeHistory, setShowTradeHistory] = useState(false);
  const [tradeHistory, setTradeHistory] = useState<any[]>([]);
  const [chartType, setChartType] = useState<ChartType>('area');
  const [assetCategory, setAssetCategory] = useState<AssetCategory>('all');
  const [priceData, setPriceData] = useState<LineData[]>([]);
  const [candleData, setCandleData] = useState<CandlestickData[]>([]);
  const [usingLiveData, setUsingLiveData] = useState(false);
  
  const filteredAssets = assetCategory === 'all' 
    ? ASSETS 
    : ASSETS.filter(a => a.category === assetCategory);
  
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Area"> | ISeriesApi<"Line"> | ISeriesApi<"Candlestick"> | null>(null);
  const priceIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastCandleRef = useRef<CandlestickData | null>(null);

  const { processPriceUpdate, permissionGranted } = usePriceAlerts();
  const { playWinSound, playLoseSound } = useNotificationSound();

  const { isConnected, prices, error: wsError } = useFinnhubWebSocket({
    symbols: ASSETS.map(a => a.symbol),
    onPriceUpdate: (tick) => {
      if (tick.symbol === selectedAsset.symbol) {
        setCurrentPrice(tick.price);
        setUsingLiveData(true);
        processPriceUpdate({ symbol: tick.symbol, price: tick.price });
        
        const now = Math.floor(Date.now() / 1000) as Time;
        
        if (chartType === 'candlestick') {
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
            (seriesRef.current as ISeriesApi<"Candlestick">).update(lastCandleRef.current);
          }
        } else {
          const newPoint: LineData = { time: now, value: tick.price };
          if (seriesRef.current) {
            (seriesRef.current as ISeriesApi<"Area" | "Line">).update(newPoint);
          }
        }
      }
    },
    onConnectionChange: (connected) => {
      if (!connected) setUsingLiveData(false);
    }
  });

  const generateInitialPriceData = useCallback((basePrice: number): LineData[] => {
    const data: LineData[] = [];
    const now = Math.floor(Date.now() / 1000);
    for (let i = 300; i >= 0; i--) {
      const time = (now - i) as Time;
      const randomChange = (Math.random() - 0.5) * 0.001 * basePrice;
      const price = basePrice + randomChange * (300 - i) / 100;
      data.push({ time, value: price });
    }
    return data;
  }, []);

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

  // Initialize chart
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
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: 'rgba(255, 255, 255, 0.4)',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.03)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.03)' },
      },
      crosshair: {
        mode: 0,
        vertLine: { color: 'rgba(34, 197, 94, 0.4)', width: 1, style: 2 },
        horzLine: { color: 'rgba(34, 197, 94, 0.4)', width: 1, style: 2 },
      },
      rightPriceScale: {
        borderColor: 'rgba(255, 255, 255, 0.06)',
        scaleMargins: { top: 0.05, bottom: 0.05 },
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

    if (chartType === 'candlestick') {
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
      setCandleData(initialData);
      candleSeries.setData(initialData);
      if (initialData.length > 0) lastCandleRef.current = initialData[initialData.length - 1];
    } else if (chartType === 'line') {
      const lineSeries = chart.addSeries(LineSeries);
      (lineSeries as any).applyOptions({
        color: '#22c55e',
        lineWidth: 2,
        priceLineVisible: true,
        lastValueVisible: true,
      });
      seriesRef.current = lineSeries;
      const initialData = generateInitialPriceData(selectedAsset.price);
      setPriceData(initialData);
      lineSeries.setData(initialData);
    } else {
      const areaSeries = chart.addSeries(AreaSeries);
      (areaSeries as any).applyOptions({
        lineColor: '#22c55e',
        topColor: 'rgba(34, 197, 94, 0.3)',
        bottomColor: 'rgba(34, 197, 94, 0.0)',
        lineWidth: 2,
        priceLineVisible: true,
        lastValueVisible: true,
      });
      seriesRef.current = areaSeries;
      const initialData = generateInitialPriceData(selectedAsset.price);
      setPriceData(initialData);
      areaSeries.setData(initialData);
    }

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
  }, [chartType, selectedAsset.price, generateInitialPriceData, generateInitialCandleData]);

  // Simulated price updates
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
      
      if (chartType === 'candlestick') {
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
          (seriesRef.current as ISeriesApi<"Candlestick">).update(lastCandleRef.current);
        }
      } else {
        const newPoint: LineData = { time: now, value: lastPrice };
        if (seriesRef.current) {
          (seriesRef.current as ISeriesApi<"Area" | "Line">).update(newPoint);
        }
      }

      setCurrentPrice(lastPrice);
      setPriceChange(((lastPrice - selectedAsset.price) / selectedAsset.price) * 100);
    }, 1000);

    return () => {
      if (priceIntervalRef.current) clearInterval(priceIntervalRef.current);
    };
  }, [selectedAsset, usingLiveData, chartType]);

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

  const expectedProfit = amount * (selectedAsset.payout / 100);
  const balance = profile?.balance || 0;

  return (
    <DashboardLayout>
      <div className="h-[calc(100vh-5rem)] flex flex-col lg:flex-row gap-0 -m-4 md:-m-6 lg:-m-8">
        {/* ===== LEFT: Chart Area ===== */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/50 bg-background/60 backdrop-blur-sm">
            {/* Asset Selector */}
            <button
              onClick={() => setShowAssetSelector(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-secondary/60 transition-colors"
            >
              <AssetLogo symbol={selectedAsset.symbol} className="w-7 h-7" />
              <div className="text-left">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-foreground">{selectedAsset.symbol}</span>
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-success/15 text-success border-0">
                    {selectedAsset.payout}%
                  </Badge>
                </div>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            </button>

            {/* Live Price */}
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className={`text-lg font-bold font-mono ${priceChange >= 0 ? 'text-success' : 'text-destructive'}`}>
                  {currentPrice.toFixed(selectedAsset.symbol.includes('JPY') ? 2 : 4)}
                </div>
                <div className={`text-[10px] flex items-center justify-end gap-0.5 ${priceChange >= 0 ? 'text-success' : 'text-destructive'}`}>
                  {priceChange >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {priceChange >= 0 ? '+' : ''}{priceChange.toFixed(3)}%
                </div>
              </div>
            </div>

            {/* Chart Controls */}
            <div className="flex items-center gap-2">
              <ToggleGroup 
                type="single" 
                value={chartType} 
                onValueChange={(v) => v && setChartType(v as ChartType)}
                className="bg-secondary/40 rounded-md p-0.5"
              >
                <ToggleGroupItem value="area" aria-label="Area Chart" className="px-2 py-1 h-7 data-[state=on]:bg-primary/20 data-[state=on]:text-primary">
                  <BarChart3 className="h-3.5 w-3.5" />
                </ToggleGroupItem>
                <ToggleGroupItem value="line" aria-label="Line Chart" className="px-2 py-1 h-7 data-[state=on]:bg-primary/20 data-[state=on]:text-primary">
                  <LineChart className="h-3.5 w-3.5" />
                </ToggleGroupItem>
                <ToggleGroupItem value="candlestick" aria-label="Candlestick Chart" className="px-2 py-1 h-7 data-[state=on]:bg-primary/20 data-[state=on]:text-primary">
                  <CandlestickChart className="h-3.5 w-3.5" />
                </ToggleGroupItem>
              </ToggleGroup>

              <div className="flex items-center gap-1 text-xs">
                {isConnected && usingLiveData ? (
                  <><Wifi className="h-3.5 w-3.5 text-success" /><span className="text-success hidden sm:inline">Live</span></>
                ) : (
                  <><WifiOff className="h-3.5 w-3.5 text-muted-foreground" /><span className="text-muted-foreground hidden sm:inline">Sim</span></>
                )}
              </div>
            </div>
          </div>

          {/* Chart */}
          <div className="flex-1 relative">
            {/* Active Trades Overlay */}
            {activeTrades.map(trade => (
              <ActiveTradeOverlay key={trade.id} trade={trade} currentPrice={currentPrice} />
            ))}
            <div ref={chartContainerRef} className="w-full h-full" />
          </div>
        </div>

        {/* ===== RIGHT: Trading Panel (OlympTrade style) ===== */}
        <div className="w-full lg:w-[320px] xl:w-[340px] border-t lg:border-t-0 lg:border-l border-border/50 bg-card/40 backdrop-blur-sm flex flex-col">
          {/* Balance Display */}
          <div className="px-4 py-3 border-b border-border/30">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center">
                  <Wallet className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Balance</p>
                  <p className="text-lg font-bold font-mono text-primary">
                    ${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
              </div>
              <VoucherRedemption />
            </div>
          </div>

          {/* Duration Section */}
          <div className="px-4 py-3 border-b border-border/30">
            <div className="flex items-center gap-2 mb-2">
              <Timer className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Duration</span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {DURATIONS.slice(0, 5).map(d => (
                <button
                  key={d.value}
                  onClick={() => setDuration(d.value)}
                  className={`py-1.5 rounded-md text-xs font-medium transition-all ${
                    duration === d.value
                      ? 'bg-primary/20 text-primary border border-primary/40'
                      : 'bg-secondary/40 text-muted-foreground hover:bg-secondary/70 border border-transparent'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-1 mt-1">
              {DURATIONS.slice(5).map(d => (
                <button
                  key={d.value}
                  onClick={() => setDuration(d.value)}
                  className={`py-1.5 rounded-md text-xs font-medium transition-all ${
                    duration === d.value
                      ? 'bg-primary/20 text-primary border border-primary/40'
                      : 'bg-secondary/40 text-muted-foreground hover:bg-secondary/70 border border-transparent'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Amount Section */}
          <div className="px-4 py-3 border-b border-border/30">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Investment</span>
            </div>
            <div className="flex items-center gap-1 bg-secondary/30 rounded-lg p-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 rounded-md hover:bg-secondary"
                onClick={() => setAmount(prev => Math.max(10, prev - 10))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <Input
                type="number"
                value={amount}
                onChange={(e) => setAmount(Math.max(10, parseInt(e.target.value) || 10))}
                className="text-center border-0 bg-transparent font-bold text-lg h-9"
              />
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 rounded-md hover:bg-secondary"
                onClick={() => setAmount(prev => prev + 10)}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {/* Quick amounts */}
            <div className="grid grid-cols-4 gap-1 mt-2">
              {[50, 100, 250, 500].map(a => (
                <button
                  key={a}
                  onClick={() => setAmount(a)}
                  className={`py-1 rounded text-xs font-medium transition-all ${
                    amount === a
                      ? 'bg-primary/20 text-primary'
                      : 'bg-secondary/30 text-muted-foreground hover:bg-secondary/50'
                  }`}
                >
                  ${a}
                </button>
              ))}
            </div>
          </div>

          {/* Profit Preview */}
          <div className="px-4 py-3 border-b border-border/30">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Payout</span>
              <span className="text-success font-bold">{selectedAsset.payout}%</span>
            </div>
            <div className="flex items-center justify-between text-sm mt-1">
              <span className="text-muted-foreground">Potential Profit</span>
              <span className="text-success font-bold">+${expectedProfit.toFixed(2)}</span>
            </div>
          </div>

          {/* Trade Buttons */}
          <div className="px-4 py-4 mt-auto space-y-2">
            <Button
              onClick={() => placeTrade('up')}
              className="w-full h-12 bg-success hover:bg-success/90 text-white font-bold text-base gap-2 rounded-xl shadow-[0_0_20px_rgba(34,197,94,0.3)]"
              disabled={balance < amount}
            >
              <ArrowUp className="h-5 w-5" />
              Buy
            </Button>
            
            <Button
              onClick={() => placeTrade('down')}
              className="w-full h-12 bg-destructive hover:bg-destructive/90 text-white font-bold text-base gap-2 rounded-xl shadow-[0_0_20px_rgba(239,68,68,0.3)]"
              disabled={balance < amount}
            >
              <ArrowDown className="h-5 w-5" />
              Sell
            </Button>
          </div>

          {/* History Button */}
          <div className="px-4 pb-4">
            <Button
              variant="outline"
              className="w-full gap-2 text-muted-foreground"
              onClick={loadTradeHistory}
            >
              <History className="h-4 w-4" />
              Trade History
            </Button>
          </div>
        </div>

        {/* ===== Asset Selector Modal ===== */}
        {showAssetSelector && (
          <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-lg">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h2 className="text-lg font-bold">Select Asset</h2>
              <Button variant="ghost" size="icon" onClick={() => setShowAssetSelector(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            
            <div className="px-4 pt-4">
              <Tabs value={assetCategory} onValueChange={(v) => setAssetCategory(v as AssetCategory)}>
                <TabsList className="grid w-full grid-cols-6 h-auto">
                  <TabsTrigger value="all" className="text-xs py-1.5">All</TabsTrigger>
                  <TabsTrigger value="forex" className="text-xs py-1.5">Forex</TabsTrigger>
                  <TabsTrigger value="crypto" className="text-xs py-1.5">Crypto</TabsTrigger>
                  <TabsTrigger value="commodities" className="text-xs py-1.5">Commo.</TabsTrigger>
                  <TabsTrigger value="stocks" className="text-xs py-1.5">Stocks</TabsTrigger>
                  <TabsTrigger value="indices" className="text-xs py-1.5">Indices</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            
            <div className="p-4 space-y-1.5 max-h-[calc(100vh-160px)] overflow-y-auto">
              {filteredAssets.map(asset => (
                <button
                  key={asset.symbol}
                  onClick={() => handleAssetChange(asset)}
                  className={`w-full p-3 rounded-xl flex items-center justify-between transition-all ${
                    selectedAsset.symbol === asset.symbol 
                      ? 'bg-primary/15 border border-primary/40' 
                      : 'bg-secondary/30 hover:bg-secondary/60 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <AssetLogo symbol={asset.symbol} className="w-9 h-9" />
                    <div className="text-left">
                      <div className="font-semibold text-sm">{asset.symbol}</div>
                      <div className="text-[11px] text-muted-foreground">{asset.name}</div>
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-2">
                    <span className={`text-xs font-medium ${asset.change >= 0 ? 'text-success' : 'text-destructive'}`}>
                      {asset.change >= 0 ? '+' : ''}{asset.change}%
                    </span>
                    <Badge variant="secondary" className="bg-success/15 text-success border-0 text-[10px]">
                      {asset.payout}%
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ===== Trade History Modal ===== */}
        {showTradeHistory && (
          <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-lg">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h2 className="text-lg font-bold">Trade History</h2>
              <Button variant="ghost" size="icon" onClick={() => setShowTradeHistory(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="p-4 space-y-2 max-h-[calc(100vh-80px)] overflow-y-auto">
              {tradeHistory.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <History className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No trades yet</p>
                </div>
              ) : (
                tradeHistory.map(trade => (
                  <div
                    key={trade.id}
                    className={`p-3 rounded-xl ${
                      trade.status === 'won' ? 'bg-success/10 border border-success/30' :
                      trade.status === 'lost' ? 'bg-destructive/10 border border-destructive/30' :
                      'bg-secondary/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center ${
                          trade.direction === 'up' ? 'bg-success/20' : 'bg-destructive/20'
                        }`}>
                          {trade.direction === 'up' ? (
                            <ArrowUp className="h-4 w-4 text-success" />
                          ) : (
                            <ArrowDown className="h-4 w-4 text-destructive" />
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-sm">{trade.asset_symbol}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {new Date(trade.created_at).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`font-bold text-sm ${
                          trade.status === 'won' ? 'text-success' :
                          trade.status === 'lost' ? 'text-destructive' :
                          'text-foreground'
                        }`}>
                          {trade.status === 'won' ? '+' : trade.status === 'lost' ? '-' : ''}
                          ${trade.status === 'won' 
                            ? (trade.amount * trade.payout_rate).toFixed(2)
                            : trade.amount.toFixed(2)
                          }
                        </div>
                        <Badge variant={
                          trade.status === 'won' ? 'default' :
                          trade.status === 'lost' ? 'destructive' :
                          'secondary'
                        } className="text-[10px]">
                          {trade.status.toUpperCase()}
                        </Badge>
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

// Active Trade Overlay Component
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
    <div className="absolute left-3 top-3 z-10 bg-background/90 backdrop-blur-lg rounded-lg p-2.5 border border-border/50 shadow-xl">
      <div className="flex items-center gap-2">
        <div className={`w-7 h-7 rounded-full flex items-center justify-center ${
          trade.direction === 'up' ? 'bg-success/20' : 'bg-destructive/20'
        }`}>
          {trade.direction === 'up' ? (
            <ArrowUp className={`h-3.5 w-3.5 ${isWinning ? 'text-success' : 'text-destructive'}`} />
          ) : (
            <ArrowDown className={`h-3.5 w-3.5 ${isWinning ? 'text-success' : 'text-destructive'}`} />
          )}
        </div>
        <div>
          <div className="text-[10px] text-muted-foreground">{trade.asset} · ${trade.amount}</div>
          <div className={`text-sm font-bold font-mono ${isWinning ? 'text-success' : 'text-destructive'}`}>
            {formatTime(timeLeft)}
          </div>
        </div>
        <div className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
          isWinning ? 'bg-success/20 text-success' : 'bg-destructive/20 text-destructive'
        }`}>
          {isWinning ? `+$${(trade.amount * trade.payout / 100).toFixed(0)}` : `-$${trade.amount}`}
        </div>
      </div>
    </div>
  );
}
