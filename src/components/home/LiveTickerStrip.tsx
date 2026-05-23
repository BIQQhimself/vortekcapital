import { useEffect, useState } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

interface Ticker {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  price_change_percentage_24h: number;
  image: string;
}

const FALLBACK: Ticker[] = [
  { id: "btc", symbol: "btc", name: "Bitcoin", current_price: 67_420, price_change_percentage_24h: 2.4, image: "" },
  { id: "eth", symbol: "eth", name: "Ethereum", current_price: 3_512, price_change_percentage_24h: 1.8, image: "" },
  { id: "sol", symbol: "sol", name: "Solana", current_price: 184, price_change_percentage_24h: 4.2, image: "" },
  { id: "bnb", symbol: "bnb", name: "BNB", current_price: 612, price_change_percentage_24h: -0.6, image: "" },
  { id: "xrp", symbol: "xrp", name: "XRP", current_price: 0.61, price_change_percentage_24h: 0.9, image: "" },
  { id: "ada", symbol: "ada", name: "Cardano", current_price: 0.47, price_change_percentage_24h: -1.2, image: "" },
  { id: "doge", symbol: "doge", name: "Dogecoin", current_price: 0.16, price_change_percentage_24h: 3.7, image: "" },
  { id: "ton", symbol: "ton", name: "Toncoin", current_price: 5.84, price_change_percentage_24h: 2.1, image: "" },
];

export function LiveTickerStrip() {
  const [tickers, setTickers] = useState<Ticker[]>(FALLBACK);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(
          "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=14&page=1&sparkline=false"
        );
        const data = await res.json();
        if (!cancelled && Array.isArray(data) && data.length) setTickers(data);
      } catch { /* keep fallback */ }
    };
    load();
    const t = setInterval(load, 60_000);
    return () => { cancelled = true; clearInterval(t); };
  }, []);

  const row = (
    <div className="flex items-center gap-10 pr-10">
      {tickers.map((t) => {
        const up = (t.price_change_percentage_24h ?? 0) >= 0;
        return (
          <div key={t.id} className="flex items-center gap-2 whitespace-nowrap">
            {t.image && <img src={t.image} alt={t.name} className="w-4 h-4 rounded-full" />}
            <span className="text-[11px] font-semibold uppercase tracking-wider text-foreground/80">{t.symbol}</span>
            <span className="text-[11px] font-mono text-foreground num">
              ${t.current_price < 1 ? t.current_price.toFixed(4) : t.current_price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </span>
            <span className={`text-[10px] font-semibold flex items-center gap-0.5 ${up ? "text-success" : "text-destructive"}`}>
              {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {Math.abs(t.price_change_percentage_24h ?? 0).toFixed(2)}%
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="relative h-10 w-full overflow-hidden border-y border-border/60 bg-card/60 backdrop-blur-xl">
      <div className="absolute inset-0 flex items-center">
        <div className="flex items-center animate-ticker">
          {row}
          {row}
        </div>
      </div>
      <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-background to-transparent z-10" />
      <div className="absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-background to-transparent z-10" />
      <div className="absolute left-3 top-1/2 -translate-y-1/2 z-20 flex items-center gap-1.5 bg-background/80 backdrop-blur px-2 py-0.5 rounded-full border border-accent/30">
        <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
        <span className="text-[10px] font-bold uppercase tracking-widest text-accent">Live</span>
      </div>
    </div>
  );
}
