import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface PriceTick {
  symbol: string;
  price: number;
  timestamp: number;
  volume?: number;
}

interface UseFinnhubWebSocketOptions {
  symbols: string[];
  onPriceUpdate?: (tick: PriceTick) => void;
  onConnectionChange?: (connected: boolean) => void;
}

// Map symbols to Finnhub format
const symbolToFinnhub: Record<string, string> = {
  'EUR/USD': 'OANDA:EUR_USD',
  'GBP/USD': 'OANDA:GBP_USD',
  'USD/JPY': 'OANDA:USD_JPY',
  'AUD/USD': 'OANDA:AUD_USD',
  'USD/CAD': 'OANDA:USD_CAD',
  'EUR/GBP': 'OANDA:EUR_GBP',
  'BTC/USD': 'BINANCE:BTCUSDT',
  'ETH/USD': 'BINANCE:ETHUSDT',
  'XAU/USD': 'OANDA:XAU_USD',
  'XAG/USD': 'OANDA:XAG_USD',
};

// Reverse mapping
const finnhubToSymbol: Record<string, string> = Object.fromEntries(
  Object.entries(symbolToFinnhub).map(([k, v]) => [v, k])
);

export function useFinnhubWebSocket({ symbols, onPriceUpdate, onConnectionChange }: UseFinnhubWebSocketOptions) {
  const [isConnected, setIsConnected] = useState(false);
  const [prices, setPrices] = useState<Record<string, PriceTick>>({});
  const [error, setError] = useState<string | null>(null);
  
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const apiKeyRef = useRef<string | null>(null);
  const reconnectAttemptsRef = useRef(0);

  const connect = useCallback(async () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    try {
      // Fetch API key from edge function if not cached
      if (!apiKeyRef.current) {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          setError('Please log in to access live market data');
          return;
        }

        const response = await supabase.functions.invoke('get-finnhub-key');
        if (response.error || !response.data?.apiKey) {
          setError('Failed to get API key');
          // Fall back to simulated data
          return;
        }
        apiKeyRef.current = response.data.apiKey;
      }

      const ws = new WebSocket(`wss://ws.finnhub.io?token=${apiKeyRef.current}`);
      
      ws.onopen = () => {
        console.log('Finnhub WebSocket connected');
        setIsConnected(true);
        setError(null);
        onConnectionChange?.(true);
        reconnectAttemptsRef.current = 0;
        
        // Subscribe to symbols
        symbols.forEach(symbol => {
          const finnhubSymbol = symbolToFinnhub[symbol];
          if (finnhubSymbol) {
            ws.send(JSON.stringify({ type: 'subscribe', symbol: finnhubSymbol }));
          }
        });
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === 'trade' && data.data) {
            data.data.forEach((trade: any) => {
              const symbol = finnhubToSymbol[trade.s] || trade.s;
              const tick: PriceTick = {
                symbol,
                price: trade.p,
                timestamp: trade.t,
                volume: trade.v
              };
              
              setPrices(prev => ({ ...prev, [symbol]: tick }));
              onPriceUpdate?.(tick);
            });
          }
        } catch (e) {
          console.error('Error parsing WebSocket message:', e);
        }
      };

      ws.onerror = (event) => {
        console.error('WebSocket error:', event);
        setError('Connection error');
      };

      ws.onclose = () => {
        console.log('Finnhub WebSocket disconnected');
        setIsConnected(false);
        onConnectionChange?.(false);
        wsRef.current = null;
        
        // Auto-reconnect with exponential backoff
        const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30000);
        reconnectAttemptsRef.current++;
        
        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, delay);
      };

      wsRef.current = ws;
    } catch (err) {
      console.error('Failed to connect to Finnhub:', err);
      setError('Failed to connect');
    }
  }, [symbols, onPriceUpdate, onConnectionChange]);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    if (wsRef.current) {
      // Unsubscribe from symbols
      symbols.forEach(symbol => {
        const finnhubSymbol = symbolToFinnhub[symbol];
        if (finnhubSymbol && wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'unsubscribe', symbol: finnhubSymbol }));
        }
      });
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsConnected(false);
  }, [symbols]);

  useEffect(() => {
    connect();
    return () => disconnect();
  }, [connect, disconnect]);

  return {
    isConnected,
    prices,
    error,
    reconnect: connect
  };
}
