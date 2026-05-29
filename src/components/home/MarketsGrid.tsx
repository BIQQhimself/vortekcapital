import { useEffect, useState } from "react";
import { TrendingUp, TrendingDown, Search } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { Stagger, StaggerItem } from "@/components/motion/Stagger";
import { Reveal } from "@/components/motion/Reveal";
import { TiltCard } from "@/components/three/TiltCard";

interface Asset {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  price_change_percentage_24h: number;
  image: string;
  market_cap?: number;
  total_volume?: number;
  sparkline_in_7d?: { price: number[] };
}

const FILTERS = ["All", "Top 10", "Gainers", "Losers"] as const;

export function MarketsGrid() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");

  useEffect(() => {
    let dead = false;
    const load = async () => {
      try {
        const r = await fetch(
          "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=12&page=1&sparkline=true&price_change_percentage=24h"
        );
        const data = await r.json();
        if (!dead && Array.isArray(data)) setAssets(data);
      } catch {}
    };
    load();
    const t = setInterval(load, 60_000);
    return () => {
      dead = true;
      clearInterval(t);
    };
  }, []);

  const list = (() => {
    if (filter === "Top 10") return assets.slice(0, 10);
    if (filter === "Gainers") return [...assets].sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h).slice(0, 10);
    if (filter === "Losers") return [...assets].sort((a, b) => a.price_change_percentage_24h - b.price_change_percentage_24h).slice(0, 10);
    return assets;
  })();

  return (
    <section className="container-prestige py-16">
      <Reveal>
        <div className="flex items-end justify-between mb-6 flex-wrap gap-4">
          <div>
            <span className="eyebrow">Live markets</span>
            <h2 className="font-display font-bold text-2xl sm:text-3xl mt-2">
              Real-time spot, ranked the way pros read them.
            </h2>
          </div>
          <p className="text-sm text-muted-foreground hidden sm:block">Updated every minute · 24h change</p>
        </div>
      </Reveal>

      <Reveal delay={0.1}>
        <div className="prestige-card p-4 mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  filter === f
                    ? "bg-accent/15 text-accent border border-accent/30"
                    : "text-muted-foreground hover:text-foreground border border-transparent"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{list.length} markets · live feed</span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-success/30 bg-success/10 text-[10px] font-bold uppercase tracking-widest text-success">
              <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> Live
            </span>
          </div>
        </div>
      </Reveal>

      {/* Table on md+, cards on mobile */}
      <Reveal delay={0.15} className="prestige-card overflow-hidden hidden md:block">
        <div className="grid grid-cols-[60px,1.6fr,1fr,1fr,1fr,1.4fr] px-5 py-3 text-[10px] uppercase tracking-widest text-muted-foreground border-b border-border/60">
          <span>#</span>
          <span>Asset</span>
          <span className="text-right">Price</span>
          <span className="text-right">24h</span>
          <span className="text-right">Volume</span>
          <span className="text-right">7d trend</span>
        </div>
        <Stagger stagger={0.04}>
          {(list.length ? list : Array(8).fill(null)).map((a: Asset | null, i: number) => (
            <StaggerItem key={a?.id || i}>
              <MarketRow a={a} rank={i + 1} />
            </StaggerItem>
          ))}
        </Stagger>
      </Reveal>

      {/* Mobile tilt cards */}
      <Stagger className="grid grid-cols-2 gap-3 md:hidden" stagger={0.05}>
        {(list.length ? list.slice(0, 8) : Array(6).fill(null)).map((a: Asset | null, i: number) => (
          <StaggerItem key={a?.id || i}>
            <TiltCard max={6}>
              <AssetTile a={a} />
            </TiltCard>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}

function MarketRow({ a, rank }: { a: Asset | null; rank: number }) {
  if (!a) {
    return <div className="h-14 border-b border-border/40 animate-pulse bg-card/30" />;
  }
  const up = (a.price_change_percentage_24h ?? 0) >= 0;
  const spark = a.sparkline_in_7d?.price?.filter((_, i) => i % 8 === 0).map((v) => ({ v })) ?? [];
  return (
    <div className="grid grid-cols-[60px,1.6fr,1fr,1fr,1fr,1.4fr] px-5 py-3 items-center border-b border-border/40 hover:bg-accent/5 transition-colors group">
      <span className="text-xs text-muted-foreground num">{rank}</span>
      <div className="flex items-center gap-3 min-w-0">
        <img src={a.image} alt={a.name} className="w-7 h-7 rounded-full ring-1 ring-border" />
        <div className="min-w-0">
          <p className="font-semibold text-sm text-foreground truncate">{a.name}</p>
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{a.symbol}</p>
        </div>
      </div>
      <p className="text-right font-mono text-sm text-foreground num">
        ${a.current_price < 1 ? a.current_price.toFixed(4) : a.current_price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
      </p>
      <p className={`text-right text-sm font-semibold inline-flex items-center justify-end gap-0.5 ${up ? "text-success" : "text-destructive"}`}>
        {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
        {Math.abs(a.price_change_percentage_24h ?? 0).toFixed(2)}%
      </p>
      <p className="text-right text-xs text-muted-foreground num">
        ${((a.total_volume ?? 0) / 1e9).toFixed(2)}B
      </p>
      <div className="h-10 ml-auto w-32">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={spark}>
            <defs>
              <linearGradient id={`row-${a.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={up ? "hsl(var(--success))" : "hsl(var(--destructive))"} stopOpacity={0.5} />
                <stop offset="100%" stopColor={up ? "hsl(var(--success))" : "hsl(var(--destructive))"} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area type="monotone" dataKey="v" stroke={up ? "hsl(var(--success))" : "hsl(var(--destructive))"} strokeWidth={1.5} fill={`url(#row-${a.id})`} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function AssetTile({ a }: { a: Asset | null }) {
  if (!a) return <div className="prestige-card h-36 animate-pulse" />;
  const up = (a.price_change_percentage_24h ?? 0) >= 0;
  const spark = a.sparkline_in_7d?.price?.filter((_, i) => i % 6 === 0).map((v) => ({ v })) ?? [];
  return (
    <div className="prestige-card p-4">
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
                <linearGradient id={`tile-${a.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={up ? "hsl(var(--success))" : "hsl(var(--destructive))"} stopOpacity={0.6} />
                  <stop offset="100%" stopColor={up ? "hsl(var(--success))" : "hsl(var(--destructive))"} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="v" stroke={up ? "hsl(var(--success))" : "hsl(var(--destructive))"} strokeWidth={1.5} fill={`url(#tile-${a.id})`} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
