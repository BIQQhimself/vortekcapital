import { Link } from "react-router-dom";
import { ArrowRight, ShieldCheck, Sparkles, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";

interface SparkPoint { v: number }

export function FeaturedHero({ ctaHref }: { ctaHref: string }) {
  const [btc, setBtc] = useState<{ price: number; change: number; spark: SparkPoint[] }>({
    price: 67420,
    change: 2.4,
    spark: Array.from({ length: 48 }, (_, i) => ({ v: 66000 + Math.sin(i / 3) * 800 + i * 30 })),
  });

  useEffect(() => {
    let dead = false;
    const load = async () => {
      try {
        const r = await fetch("https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=1");
        const j = await r.json();
        if (dead || !j?.prices) return;
        const prices = j.prices.map((p: [number, number]) => p[1]);
        const last = prices[prices.length - 1];
        const first = prices[0];
        const change = ((last - first) / first) * 100;
        setBtc({
          price: last,
          change,
          spark: prices.filter((_: number, i: number) => i % 4 === 0).map((v: number) => ({ v })),
        });
      } catch {}
    };
    load();
    const t = setInterval(load, 60_000);
    return () => { dead = true; clearInterval(t); };
  }, []);

  const up = btc.change >= 0;

  return (
    <section className="container-prestige pt-10 lg:pt-16 pb-12">
      <div className="grid lg:grid-cols-12 gap-8 items-stretch">
        {/* Featured editorial */}
        <div className="lg:col-span-7 relative">
          <span className="eyebrow">Institutional-grade crypto</span>
          <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-6xl xl:text-7xl leading-[1.02] tracking-tight mt-4">
            <span className="text-foreground">The new standard for</span>{" "}
            <span className="prestige-text">digital asset</span>{" "}
            <span className="text-foreground">investment.</span>
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground max-w-xl mt-6 leading-relaxed">
            Vortek Capital pairs the rigor of a wealth desk with the velocity of a pro trading terminal —
            <span className="text-foreground/90"> daily yield plans, 90+ tradable assets, and on-chain custody you can verify.</span>
          </p>

          <div className="flex flex-wrap gap-3 mt-8">
            <Link to={ctaHref}>
              <Button size="lg" className="bg-gradient-gold text-accent-foreground hover:opacity-95 shadow-gold px-6 h-12">
                Open an account
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </Link>
            <Link to="/investment-plans">
              <Button size="lg" variant="outline" className="border-border/80 h-12 px-6">View plans</Button>
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-6 mt-10 max-w-lg">
            <Stat label="Assets under management" value="$184M+" />
            <Stat label="Verified investors" value="92,400" />
            <Stat label="Paid out (30d)" value="$11.4M" />
          </div>
        </div>

        {/* Live BTC card */}
        <div className="lg:col-span-5">
          <div className="prestige-card h-full p-6 lg:p-7 flex flex-col">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Featured market</p>
                <p className="font-display font-bold text-xl mt-1">Bitcoin · BTC/USD</p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-accent/30 bg-accent/10 text-[10px] font-bold uppercase tracking-widest text-accent">
                <Activity className="h-3 w-3" /> Live
              </span>
            </div>

            <div className="mt-5 flex items-end gap-3">
              <p className="text-4xl lg:text-5xl font-display font-bold num text-foreground">
                ${btc.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </p>
              <span className={`mb-1.5 text-sm font-semibold ${up ? "text-success" : "text-destructive"}`}>
                {up ? "▲" : "▼"} {Math.abs(btc.change).toFixed(2)}%
              </span>
            </div>

            <div className="h-32 mt-4 -mx-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={btc.spark}>
                  <defs>
                    <linearGradient id="heroGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--accent))" stopOpacity={0.6} />
                      <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="v" stroke="hsl(var(--accent))" strokeWidth={2} fill="url(#heroGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-3 gap-3 mt-5 pt-5 border-t border-border/60 text-xs">
              <Stat label="24h vol" value="$48.2B" small />
              <Stat label="Dom." value="54.2%" small />
              <Stat label="Spread" value="0.02%" small />
            </div>

            <div className="mt-5 flex items-center gap-2 text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-accent" />
              Custody segregated · daily reconciliation
              <Sparkles className="h-3.5 w-3.5 text-accent ml-auto" />
              Powered by Vortek
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value, small = false }: { label: string; value: string; small?: boolean }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className={`font-display font-bold text-foreground num ${small ? "text-base mt-1" : "text-lg mt-1.5"}`}>{value}</p>
    </div>
  );
}
