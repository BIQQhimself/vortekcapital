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
import { FuturisticBalance } from '@/components/trading/FuturisticBalance';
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
  CandlestickChart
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
  // Forex Cross Pairs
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
  { value: 5, label: '5 sec' },
  { value: 10, label: '10 sec' },
  { value: 15, label: '15 sec' },
  { value: 30, label: '30 sec' },
  { value: 60, label: '1 min' },
  { value: 120, label: '2 min' },
  { value: 300, label: '5 min' },
  { value: 600, label: '10 min' },
  { value: 900, label: '15 min' },
];

export default function BinaryTrading() {
  const { profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  
  const [selectedAsset, setSelectedAsset] = useState<Asset>(ASSETS[0]);
  const [currentPrice, setCurrentPrice] = useState(ASSETS[0].price);
  const [priceChange, setPriceChange] = useState(0);
  const [amount, setAmount] = useState(100);
  const [duration, setDuration] = useState(30);
  const [activeTrades, setActiveTrades] = useState<ActiveTrade[]>([]);
  const [showAssetSelector, setShowAssetSelector] = useState(false);
  const [showTradeHistory, setShowTradeHistory] = useState(false);
  const [tradeHistory, setTradeHistory] = useState<any[]>([]);
  const [chartType, setChartType] = useState<ChartType>('area');
  const [assetCategory, setAssetCategory] = useState<AssetCategory>('all');
  const [priceData, setPriceData] = useState<LineData[]>([]);
  const [candleData, setCandleData] = useState<CandlestickData[]>([]);
  const [usingLiveData, setUsingLiveData] = useState(false);
  
  // Filter assets by category
  const filteredAssets = assetCategory === 'all' 
    ? ASSETS 
    : ASSETS.filter(a => a.category === assetCategory);
  
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Area"> | ISeriesApi<"Line"> | ISeriesApi<"Candlestick"> | null>(null);
  const priceIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastCandleRef = useRef<CandlestickData | null>(null);

  // Price alerts integration
  const { processPriceUpdate, permissionGranted } = usePriceAlerts();
  
  // Sound effects
  const { playWinSound, playLoseSound } = useNotificationSound();

  // Finnhub WebSocket integration
  const { isConnected, prices, error: wsError } = useFinnhubWebSocket({
    symbols: ASSETS.map(a => a.symbol),
    onPriceUpdate: (tick) => {
      if (tick.symbol === selectedAsset.symbol) {
        setCurrentPrice(tick.price);
        setUsingLiveData(true);
        
        // Process for price alerts
        processPriceUpdate({ symbol: tick.symbol, price: tick.price });
        
        // Update chart
        const now = Math.floor(Date.now() / 1000) as Time;
        
        if (chartType === 'candlestick') {
          // Update candlestick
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
      if (!connected) {
        setUsingLiveData(false);
      }
    }
  });

  // Generate initial data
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

  // Initialize and update chart based on type
  useEffect(() => {
    if (!chartContainerRef.current) return;

    // Store reference to check if component is still mounted
    let isMounted = true;
    let localChart: IChartApi | null = null;

    // Clear existing chart safely
    if (chartRef.current) {
      try {
        chartRef.current.remove();
      } catch (e) {
        // Chart already disposed, ignore
      }
      chartRef.current = null;
      seriesRef.current = null;
    }

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: 'rgba(255, 255, 255, 0.5)',
      },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.05)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.05)' },
      },
      crosshair: {
        mode: 0,
        vertLine: { color: 'rgba(0, 255, 255, 0.5)', width: 1, style: 2 },
        horzLine: { color: 'rgba(0, 255, 255, 0.5)', width: 1, style: 2 },
      },
      rightPriceScale: {
        borderColor: 'rgba(255, 255, 255, 0.1)',
        scaleMargins: { top: 0.1, bottom: 0.1 },
      },
      timeScale: {
        borderColor: 'rgba(255, 255, 255, 0.1)',
        timeVisible: true,
        secondsVisible: true,
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
    });

    localChart = chart;
    chartRef.current = chart;

    // Create series based on type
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
      if (initialData.length > 0) {
        lastCandleRef.current = initialData[initialData.length - 1];
      }
    } else if (chartType === 'line') {
      const lineSeries = chart.addSeries(LineSeries);
      (lineSeries as any).applyOptions({
        color: 'rgba(0, 255, 255, 1)',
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
        lineColor: 'rgba(0, 255, 255, 1)',
        topColor: 'rgba(0, 255, 255, 0.4)',
        bottomColor: 'rgba(0, 255, 255, 0.0)',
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
        } catch (e) {
          // Chart disposed, ignore
        }
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    return () => {
      isMounted = false;
      window.removeEventListener('resize', handleResize);
      if (localChart) {
        try {
          localChart.remove();
        } catch (e) {
          // Chart already disposed, ignore
        }
      }
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [chartType, selectedAsset.price, generateInitialPriceData, generateInitialCandleData]);

  // Simulated price updates (fallback when WebSocket not available)
  useEffect(() => {
    if (usingLiveData) {
      if (priceIntervalRef.current) {
        clearInterval(priceIntervalRef.current);
      }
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
          lastCandleRef.current = {
            time: now,
            open: lastPrice,
            high: lastPrice,
            low: lastPrice,
            close: lastPrice
          };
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
      if (priceIntervalRef.current) {
        clearInterval(priceIntervalRef.current);
      }
    };
  }, [selectedAsset, usingLiveData, chartType]);

  // Check and settle active trades
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveTrades(prev => {
        const now = new Date();
        const settled: ActiveTrade[] = [];
        const remaining: ActiveTrade[] = [];

        prev.forEach(trade => {
          if (now >= trade.expiresAt) {
            settled.push(trade);
          } else {
            remaining.push(trade);
          }
        });

        settled.forEach(trade => settleTrade(trade));
        return remaining;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [currentPrice]);

  // Settle a trade - use 'trade_profit' for wins
  const settleTrade = async (trade: ActiveTrade) => {
    const won = trade.direction === 'up' 
      ? currentPrice > trade.entryPrice 
      : currentPrice < trade.entryPrice;
    
    const profitAmount = won ? trade.amount * (trade.payout / 100) : 0;
    
    // Play sound effect
    if (won) {
      playWinSound();
    } else {
      playLoseSound();
    }
    
    if (won) {
      const newBalance = (profile?.balance || 0) + trade.amount + profitAmount;
      await supabase.from('profiles').update({ balance: newBalance }).eq('id', profile?.id);
      
      // Record winning transaction as trade_profit
      await supabase.from('transactions').insert({
        user_id: profile?.id,
        type: 'trade_profit' as any,
        amount: trade.amount + profitAmount,
        status: 'approved',
        admin_note: `Binary trade WIN: ${trade.asset} ${trade.direction.toUpperCase()} - Entry: ${trade.entryPrice.toFixed(4)}, Exit: ${currentPrice.toFixed(4)}, Profit: $${profitAmount.toFixed(2)}`
      });
    }

    // Update trade status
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

  // Place a trade - use 'trade' type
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

    // Deduct from balance immediately
    const newBalance = (profile.balance || 0) - amount;
    await supabase.from('profiles').update({ balance: newBalance }).eq('id', profile.id);

    // Record trade in database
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

    // Record trade transaction (not investment)
    await supabase.from('transactions').insert({
      user_id: profile.id,
      type: 'trade' as any,
      amount,
      status: 'approved',
      admin_note: `Binary trade: ${selectedAsset.symbol} ${direction.toUpperCase()} for ${duration}s at ${currentPrice.toFixed(4)}`
    });

    const newTrade: ActiveTrade = {
      id: tradeData.id,
      direction,
      amount,
      entryPrice: currentPrice,
      expiresAt,
      asset: selectedAsset.symbol,
      payout
    };

    setActiveTrades(prev => [...prev, newTrade]);
    refreshProfile();

    toast({
      title: `Trade Placed: ${direction.toUpperCase()}`,
      description: `$${amount} on ${selectedAsset.symbol} for ${duration}s at ${currentPrice.toFixed(4)}`
    });
  };

  // Load trade history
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

  // Change asset
  const handleAssetChange = (asset: Asset) => {
    setSelectedAsset(asset);
    setCurrentPrice(asset.price);
    setShowAssetSelector(false);
    setUsingLiveData(false);
    
    // Chart will reinitialize via useEffect
  };

  const expectedProfit = amount * (selectedAsset.payout / 100);
  const balance = profile?.balance || 0;

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-transparent text-foreground pb-32">
        {/* Header */}
        <div className="sticky top-0 z-20 bg-background/80 backdrop-blur-lg border-b border-border p-3">
          <div className="flex items-center justify-between gap-2">
            {/* Asset Selector */}
            <button
              onClick={() => setShowAssetSelector(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-secondary/50 hover:bg-secondary/80 transition-colors"
            >
              <AssetLogo symbol={selectedAsset.symbol} className="w-8 h-8" />
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm">{selectedAsset.symbol}</span>
                  <Badge variant="secondary" className="text-xs bg-success/20 text-success">
                    {selectedAsset.payout}%
                  </Badge>
                </div>
              </div>
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            </button>
            
            {/* Voucher Redemption */}
            <VoucherRedemption />

            {/* Chart Type Selector */}
            <ToggleGroup 
              type="single" 
              value={chartType} 
              onValueChange={(value) => value && setChartType(value as ChartType)}
              className="bg-secondary/50 rounded-lg p-1"
            >
              <ToggleGroupItem value="area" aria-label="Area Chart" className="px-2 py-1">
                <BarChart3 className="h-4 w-4" />
              </ToggleGroupItem>
              <ToggleGroupItem value="line" aria-label="Line Chart" className="px-2 py-1">
                <LineChart className="h-4 w-4" />
              </ToggleGroupItem>
              <ToggleGroupItem value="candlestick" aria-label="Candlestick Chart" className="px-2 py-1">
                <CandlestickChart className="h-4 w-4" />
              </ToggleGroupItem>
            </ToggleGroup>

            {/* Connection Status & Balance */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                {isConnected && usingLiveData ? (
                  <>
                    <Wifi className="h-4 w-4 text-success" />
                    <span className="text-xs text-success hidden sm:inline">Live</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground hidden sm:inline">Sim</span>
                  </>
                )}
              </div>
              <FuturisticBalance balance={balance} />
            </div>
          </div>
        </div>

        {/* Chart Section */}
        <div className="relative">
          {/* Live Price Display */}
          <div className="absolute top-4 right-4 z-10 text-right">
            <div className={`text-2xl md:text-3xl font-bold font-mono transition-colors ${
              priceChange >= 0 ? 'text-success' : 'text-destructive'
            }`}>
              {currentPrice.toFixed(selectedAsset.symbol.includes('JPY') ? 2 : 4)}
            </div>
            <div className={`text-sm flex items-center justify-end gap-1 ${
              priceChange >= 0 ? 'text-success' : 'text-destructive'
            }`}>
              {priceChange >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
              {priceChange >= 0 ? '+' : ''}{priceChange.toFixed(3)}%
            </div>
          </div>

          {/* Active Trades Overlay */}
          {activeTrades.map(trade => (
            <ActiveTradeOverlay key={trade.id} trade={trade} currentPrice={currentPrice} />
          ))}

          {/* Chart */}
          <div 
            ref={chartContainerRef} 
            className="w-full h-[350px] md:h-[450px]"
          />
        </div>

        {/* Trading Controls - Fixed at bottom */}
        <div className="fixed bottom-0 left-0 right-0 lg:left-64 bg-background/90 backdrop-blur-lg border-t border-border p-4 z-30">
          {/* Duration & Amount */}
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex-1">
              <label className="text-xs text-muted-foreground mb-1 block">Fixed Time mode</label>
              <div className="flex items-center gap-2 bg-secondary/50 rounded-lg p-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => {
                    const currentIndex = DURATIONS.findIndex(d => d.value === duration);
                    if (currentIndex > 0) {
                      setDuration(DURATIONS[currentIndex - 1].value);
                    }
                  }}
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <Select value={duration.toString()} onValueChange={(v) => setDuration(parseInt(v))}>
                  <SelectTrigger className="w-20 border-0 bg-transparent text-center font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DURATIONS.map(d => (
                      <SelectItem key={d.value} value={d.value.toString()}>{d.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => {
                    const currentIndex = DURATIONS.findIndex(d => d.value === duration);
                    if (currentIndex < DURATIONS.length - 1) {
                      setDuration(DURATIONS[currentIndex + 1].value);
                    }
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex-1">
              <label className="text-xs text-muted-foreground mb-1 block text-right">
                Profit: <span className="text-success">+${expectedProfit.toFixed(2)}</span>
              </label>
              <div className="flex items-center gap-2 bg-secondary/50 rounded-lg p-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setAmount(prev => Math.max(10, prev - 10))}
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <div className="flex-1 text-center">
                  <Input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(Math.max(10, parseInt(e.target.value) || 10))}
                    className="text-center border-0 bg-transparent font-semibold"
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setAmount(prev => prev + 10)}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* Trade Buttons */}
          <div className="flex gap-3">
            <Button
              onClick={() => placeTrade('down')}
              className="flex-1 h-14 bg-destructive hover:bg-destructive/90 text-destructive-foreground font-bold text-lg gap-2 rounded-xl"
              disabled={balance < amount}
            >
              Down
              <ArrowDown className="h-5 w-5" />
            </Button>
            
            <Button
              variant="outline"
              size="icon"
              className="h-14 w-14 rounded-xl"
              onClick={loadTradeHistory}
            >
              <History className="h-5 w-5" />
            </Button>
            
            <Button
              onClick={() => placeTrade('up')}
              className="flex-1 h-14 bg-success hover:bg-success/90 text-success-foreground font-bold text-lg gap-2 rounded-xl"
              disabled={balance < amount}
            >
              Up
              <ArrowUp className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Asset Selector Modal */}
        {showAssetSelector && (
          <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-lg">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h2 className="text-lg font-bold">Select Asset</h2>
              <Button variant="ghost" size="icon" onClick={() => setShowAssetSelector(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            
            {/* Category Tabs */}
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
            
            <div className="p-4 space-y-2 max-h-[calc(100vh-160px)] overflow-y-auto">
              {filteredAssets.map(asset => (
                <button
                  key={asset.symbol}
                  onClick={() => handleAssetChange(asset)}
                  className={`w-full p-4 rounded-xl flex items-center justify-between transition-colors ${
                    selectedAsset.symbol === asset.symbol 
                      ? 'bg-primary/20 border border-primary' 
                      : 'bg-secondary/50 hover:bg-secondary/80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <AssetLogo symbol={asset.symbol} className="w-10 h-10" />
                    <div className="text-left">
                      <div className="font-semibold">{asset.symbol}</div>
                      <div className="text-xs text-muted-foreground">{asset.name}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge variant="secondary" className="bg-success/20 text-success">
                      {asset.payout}%
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Trade History Modal */}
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
                    className={`p-4 rounded-xl ${
                      trade.status === 'won' ? 'bg-success/10 border border-success/30' :
                      trade.status === 'lost' ? 'bg-destructive/10 border border-destructive/30' :
                      'bg-secondary/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          trade.direction === 'up' ? 'bg-success/20' : 'bg-destructive/20'
                        }`}>
                          {trade.direction === 'up' ? (
                            <ArrowUp className="h-5 w-5 text-success" />
                          ) : (
                            <ArrowDown className="h-5 w-5 text-destructive" />
                          )}
                        </div>
                        <div>
                          <div className="font-semibold">{trade.asset_symbol}</div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(trade.created_at).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`font-bold ${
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
                        } className="text-xs">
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
    <div className="absolute left-4 top-4 z-10 bg-background/90 backdrop-blur-lg rounded-xl p-3 border border-border shadow-xl">
      <div className="flex items-center gap-3">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
          trade.direction === 'up' ? 'bg-success/20' : 'bg-destructive/20'
        }`}>
          {trade.direction === 'up' ? (
            <ArrowUp className={`h-4 w-4 ${isWinning ? 'text-success' : 'text-destructive'}`} />
          ) : (
            <ArrowDown className={`h-4 w-4 ${isWinning ? 'text-success' : 'text-destructive'}`} />
          )}
        </div>
        <div>
          <div className="text-xs text-muted-foreground">${trade.amount}</div>
          <div className={`text-sm font-bold font-mono ${isWinning ? 'text-success' : 'text-destructive'}`}>
            {formatTime(timeLeft)}
          </div>
        </div>
        <div className={`text-xs px-2 py-1 rounded ${
          isWinning ? 'bg-success/20 text-success' : 'bg-destructive/20 text-destructive'
        }`}>
          {isWinning ? `+$${(trade.amount * trade.payout / 100).toFixed(0)}` : `-$${trade.amount}`}
        </div>
      </div>
    </div>
  );
}
