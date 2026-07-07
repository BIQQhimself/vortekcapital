import { Link } from "react-router-dom";
import { ArrowRight, ShieldCheck, Sparkles, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { motion, useScroll, useTransform } from "framer-motion";
import { Reveal } from "@/components/motion/Reveal";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { CountUp } from "@/components/motion/CountUp";
import { HeroSceneLazy } from "@/components/three/HeroSceneLazy";
import { ShimmerText } from "@/components/fx/ShimmerText";
import { LivePulse } from "@/components/fx/LivePulse";
import { DigitRoll } from "@/components/fx/DigitRoll";
import { SpotlightCard } from "@/components/fx/SpotlightCard";

interface SparkPoint {
  v: number;
}

export function FeaturedHero({ ctaHref }: { ctaHref: string }) {
  const { scrollY } = useScroll();
  const orbY = useTransform(scrollY, [0, 600], [0, -120]);
  const sceneScale = useTransform(scrollY, [0, 600], [1, 1.08]);

  const [btc, setBtc] = useState<{ price: number; change: number; spark: SparkPoint[] }>({
    price: 67420,
    change: 2.4,
    spark: Array.from({ length: 48 }, (_, i) => ({ v: 66000 + Math.sin(i / 3) * 800 + i * 30 })),
  });

  useEffect(() => {
    let dead = false;
    const load = async () => {
      try {
        const r = await fetch(
          "https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=1"
        );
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
    return () => {
      dead = true;
      clearInterval(t);
    };
  }, []);

  const up = btc.change >= 0;
  const words = ["The", "new", "standard", "for"];
  const words2 = ["digital", "asset", "investment."];

  return (
    <section className="container-prestige pt-10 lg:pt-16 pb-12 relative">
      {/* Parallax orbs */}
      <motion.div
        style={{ y: orbY }}
        className="pointer-events-none absolute -top-10 -right-10 w-[40vw] h-[40vw] rounded-full bg-accent/10 blur-[120px]"
        aria-hidden
      />
      <motion.div
        style={{ y: orbY }}
        className="pointer-events-none absolute top-40 -left-10 w-[35vw] h-[35vw] rounded-full bg-primary/15 blur-[140px]"
        aria-hidden
      />

      <div className="grid lg:grid-cols-12 gap-8 items-stretch relative">
        {/* Featured editorial */}
        <div className="lg:col-span-7 relative">
          <motion.span
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="eyebrow"
          >
            Institutional-grade crypto
          </motion.span>
          <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-6xl xl:text-7xl leading-[1.02] tracking-tight mt-4">
            {words.map((w, i) => (
              <motion.span
                key={i}
                className="inline-block mr-3 text-foreground"
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.1 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
              >
                {w}
              </motion.span>
            ))}
            <br className="hidden sm:block" />
            {words2.map((w, i) => (
              <motion.span
                key={i}
                className={`inline-block mr-3 ${i < 2 ? "prestige-text" : "text-foreground"}`}
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.5 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
              >
                {w}
              </motion.span>
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.85 }}
            className="text-base sm:text-lg text-muted-foreground max-w-xl mt-6 leading-relaxed"
          >
            Vortek Capital pairs the rigor of a wealth desk with the velocity of a pro trading terminal —
            <span className="text-foreground/90">
              {" "}
              daily yield plans, 90+ tradable assets, and on-chain custody you can verify.
            </span>
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1.0 }}
            className="flex flex-wrap gap-3 mt-8"
          >
            <Link to={ctaHref}>
              <MagneticButton>
                <Button
                  size="lg"
                  className="bg-gradient-gold text-accent-foreground hover:opacity-95 shadow-gold px-6 h-12"
                >
                  Open an account
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </MagneticButton>
            </Link>
            <Link to="/investment-plans">
              <Button size="lg" variant="outline" className="border-border/80 h-12 px-6">
                View plans
              </Button>
            </Link>
          </motion.div>

          <Reveal delay={0.2} className="grid grid-cols-3 gap-6 mt-10 max-w-lg">
            <Stat label="Assets under management" prefix="$" to={184} suffix="M+" />
            <Stat label="Verified investors" to={92400} />
            <Stat label="Paid out (30d)" prefix="$" to={11.4} decimals={1} suffix="M" />
          </Reveal>
        </div>

        {/* Live BTC card + 3D scene stacked */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <motion.div style={{ scale: sceneScale }} className="relative h-56 lg:h-72 rounded-2xl overflow-hidden border border-border/60 bg-gradient-emerald">
            <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_30%_30%,hsl(44_60%_56%/0.18),transparent_60%)]" />
            <HeroSceneLazy className="absolute inset-0" />
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[10px] uppercase tracking-widest text-foreground/70 pointer-events-none">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3 w-3 text-accent" /> Vortek live engine
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                rendering
              </span>
            </div>
          </motion.div>

          <Reveal delay={0.15} y={20} className="prestige-card p-6 lg:p-7 flex flex-col">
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

            <div className="h-28 mt-4 -mx-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={btc.spark}>
                  <defs>
                    <linearGradient id="heroGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--accent))" stopOpacity={0.6} />
                      <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="v"
                    stroke="hsl(var(--accent))"
                    strokeWidth={2}
                    fill="url(#heroGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-3 gap-3 mt-5 pt-5 border-t border-border/60 text-xs">
              <Mini label="24h vol" value="$48.2B" />
              <Mini label="Dom." value="54.2%" />
              <Mini label="Spread" value="0.02%" />
            </div>

            <div className="mt-5 flex items-center gap-2 text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-accent" />
              Custody segregated · daily reconciliation
              <Sparkles className="h-3.5 w-3.5 text-accent ml-auto" />
              Powered by Vortek
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Stat({
  label,
  to,
  prefix = "",
  suffix = "",
  decimals = 0,
}: {
  label: string;
  to: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="font-display font-bold text-foreground num text-lg mt-1.5">
        <CountUp to={to} prefix={prefix} suffix={suffix} decimals={decimals} />
      </p>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="font-display font-bold text-foreground num text-base mt-1">{value}</p>
    </div>
  );
}
