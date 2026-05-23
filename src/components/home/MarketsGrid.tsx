import { useEffect, useState } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";

interface Asset {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  price_change_percentage_24h: number;
  image: string;
  sparkline_in_7d?: { price: number[] };
}

export function MarketsGrid() {
  const [assets, setAssets] = useState<Asset[]>([]);

  useEffect(() => {
    let dead = false;
    const load = async () => {
      try {
        const r = await fetch(
          "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=8&page=1&sparkline=true&price_change_percentage=24h"
        );
        const data = await r.json();
        if (!dead && Array.isArray(data)) setAssets(data);
      } catch {}
    };
    load();
    const t = setInterval(load, 60_000);
    return () => { dead = true; clearInterval(t); };
  }, []);

  return (
    <section className="container-prestige py-12">
      <div className="flex items-end justify-between mb-6">
        <div>
          <span className="eyebrow">Markets</span>
          <h2 className="font-display font-bold text-2xl sm:text-3xl mt-2">Tradable today</h2>
        </div>
        <p className="text-sm text-muted-foreground hidden sm:block">Real-time spot prices · 24h change</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {(assets.length ? assets : Array(8).fill(null)).map((a, i) => (
          <AssetTile key={a?.id || i} a={a} />
        ))}
      </div>
    </section>
  );
}

function AssetTile({ a }: { a: Asset | null }) {
  if (!a) {
    return <div className="prestige-card h-36 animate-pulse" />;
  }
  const up = a.price_change_percentage_24h >= 0;
  const spark = a.sparkline_in_7d?.price?.filter((_, i) => i % 6 === 0).map((v) => ({ v })) ?? [];
  return (
    <div className="prestige-card p-4 group">
      <div className="flex items-center gap-2">
        <img src={a.image} alt={a.name} className="w-7 h-7 rounded-full ring-1 ring-border" />
        <div className="min-w-0">
          <p className="font-semibold text-sm text-foreground truncate">{a.name}</p>
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{a.symbol}/USD</p>
        </div>
      </div>
      <p className="font-display font-bold text-xl mt-3 num text-foreground">
        ${a.current_price < 1 ? a.current_price.toFixed(4) : a.current_price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
      </p>
      <div className="flex items-center justify-between mt-1">
        <span className={`text-xs font-semibold inline-flex items-center gap-0.5 ${up ? "text-success" : "text-destructive"}`}>
          {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          {Math.abs(a.price_change_percentage_24h ?? 0).toFixed(2)}%
        </span>
        <div className="h-8 w-20">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={spark}>
              <defs>
                <linearGradient id={`grd-${a.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={up ? "hsl(var(--success))" : "hsl(var(--destructive))"} stopOpacity={0.6} />
                  <stop offset="100%" stopColor={up ? "hsl(var(--success))" : "hsl(var(--destructive))"} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="v" stroke={up ? "hsl(var(--success))" : "hsl(var(--destructive))"} strokeWidth={1.5} fill={`url(#grd-${a.id})`} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
