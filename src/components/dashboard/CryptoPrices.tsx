import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface CryptoPrice {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  price_change_percentage_24h: number;
  image: string;
}

const CRYPTO_IDS = [
  "bitcoin", "ethereum", "tether", "binancecoin", "ripple", "cardano", 
  "solana", "polkadot", "dogecoin", "avalanche-2", "chainlink", "polygon",
  "litecoin", "uniswap", "stellar", "cosmos", "monero", "tron",
  "shiba-inu", "wrapped-bitcoin", "dai", "bitcoin-cash", "near", "aptos",
  "internet-computer", "filecoin", "hedera-hashgraph", "vechain", "lido-dao",
  "arbitrum", "optimism", "injective-protocol", "render-token", "the-graph"
];

export function CryptoPrices() {
  const [prices, setPrices] = useState<CryptoPrice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPrices();
    const interval = setInterval(fetchPrices, 60000); // Update every minute
    return () => clearInterval(interval);
  }, []);

  const fetchPrices = async () => {
    try {
      const response = await fetch(
        `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${CRYPTO_IDS.join(',')}&order=market_cap_desc&per_page=18&page=1&sparkline=false`
      );
      
      if (response.ok) {
        const data = await response.json();
        setPrices(data);
      }
    } catch (error) {
      console.error("Failed to fetch crypto prices:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="text-foreground">Crypto Market</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto pb-2">
            <div className="flex gap-3 min-w-max">
              {[...Array(35)].map((_, i) => (
                <div key={i} className="p-3 rounded-lg bg-secondary/50 animate-pulse h-20 min-w-[140px] flex-shrink-0" />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle className="text-foreground flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-primary" />
          Crypto Market Prices
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto pb-2">
          <div className="flex gap-3 min-w-max">
          {prices.map((crypto) => (
            <div
              key={crypto.id}
              className="p-3 rounded-lg bg-secondary/50 border border-border hover:bg-secondary transition-colors min-w-[140px] flex-shrink-0"
            >
              <div className="flex items-center gap-2 mb-2">
                <img src={crypto.image} alt={crypto.name} className="w-5 h-5" />
                <span className="text-xs font-medium text-foreground uppercase truncate">
                  {crypto.symbol}
                </span>
              </div>
              <p className="text-sm font-bold text-foreground">
                ${crypto.current_price.toLocaleString(undefined, { 
                  minimumFractionDigits: 2,
                  maximumFractionDigits: crypto.current_price < 1 ? 6 : 2
                })}
              </p>
              <div className={`flex items-center gap-1 text-xs mt-1 ${
                crypto.price_change_percentage_24h > 0 
                  ? 'text-green-500' 
                  : crypto.price_change_percentage_24h < 0 
                    ? 'text-red-500' 
                    : 'text-muted-foreground'
              }`}>
                {crypto.price_change_percentage_24h > 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : crypto.price_change_percentage_24h < 0 ? (
                  <TrendingDown className="h-3 w-3" />
                ) : (
                  <Minus className="h-3 w-3" />
                )}
                <span>{Math.abs(crypto.price_change_percentage_24h).toFixed(2)}%</span>
              </div>
            </div>
          ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
