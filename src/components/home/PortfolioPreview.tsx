import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import { Area, AreaChart, ResponsiveContainer, Cell, Pie, PieChart, Tooltip } from "recharts";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { CountUp } from "@/components/motion/CountUp";

const data = Array.from({ length: 36 }, (_, i) => ({
  x: i,
  v: 10000 + Math.sin(i / 4) * 800 + i * 220 + (i > 24 ? 1200 : 0),
}));

const allocation = [
  { name: "BTC", value: 42, color: "hsl(44 70% 60%)" },
  { name: "ETH", value: 24, color: "hsl(160 70% 38%)" },
  { name: "Stables", value: 18, color: "hsl(160 30% 50%)" },
  { name: "Alts", value: 16, color: "hsl(44 50% 40%)" },
];

export function PortfolioPreview() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1600);
      setProgress(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView]);

  const visible = data.slice(0, Math.max(2, Math.floor(data.length * progress)));

  return (
    <section ref={ref} className="container-prestige py-16">
      <Reveal>
        <div className="flex items-end justify-between mb-8 flex-wrap gap-4">
          <div>
            <span className="eyebrow">Portfolio overview</span>
            <h2 className="font-display font-bold text-2xl sm:text-3xl mt-2">
              See your capital compound, day by day.
            </h2>
          </div>
          <p className="text-sm text-muted-foreground max-w-sm">
            Live P&amp;L, allocation breakdown and yield accrual — all in one institutional dashboard.
          </p>
        </div>
      </Reveal>

      <div className="grid lg:grid-cols-3 gap-4">
        <Reveal className="lg:col-span-2 prestige-card p-6" y={30}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Portfolio value</p>
              <p className="font-display font-bold text-3xl md:text-4xl mt-2 num">
                $<CountUp to={184230.42} decimals={2} />
              </p>
              <p className="text-sm text-success font-semibold mt-1 inline-flex items-center gap-1">
                <ArrowUpRight className="h-4 w-4" />
                +<CountUp to={12.84} decimals={2} suffix="%" /> · last 30d
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-success/30 bg-success/10 text-[10px] font-bold uppercase tracking-widest text-success">
              <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> Live
            </span>
          </div>

          <div className="h-56 mt-6 -mx-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={visible}>
                <defs>
                  <linearGradient id="pfGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--accent))" stopOpacity={0.55} />
                    <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [`$${v.toLocaleString(undefined, { maximumFractionDigits: 0 })}`, "Value"]}
                  labelFormatter={() => ""}
                />
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke="hsl(var(--accent))"
                  strokeWidth={2.5}
                  fill="url(#pfGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-border/60 text-xs">
            <Mini label="Realized" value={`$${(8420).toLocaleString()}`} pos />
            <Mini label="Unrealized" value={`$${(3210).toLocaleString()}`} pos />
            <Mini label="Yield (30d)" value="$11,402" pos />
          </div>
        </Reveal>

        <Reveal className="prestige-card p-6" delay={0.1} y={30}>
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Allocation</p>
          <div className="h-44 mt-3 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={allocation}
                  dataKey="value"
                  innerRadius={48}
                  outerRadius={70}
                  paddingAngle={3}
                  startAngle={90}
                  endAngle={90 - 360 * progress}
                  isAnimationActive={false}
                  stroke="none"
                >
                  {allocation.map((a) => (
                    <Cell key={a.name} fill={a.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Risk score</p>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: inView ? 1 : 0 }}
                transition={{ delay: 0.6 }}
                className="font-display font-bold text-xl num text-accent"
              >
                Moderate
              </motion.p>
            </div>
          </div>
          <ul className="space-y-2 mt-3">
            {allocation.map((a) => (
              <li key={a.name} className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2">
                  <span className="w-2 h-2 rounded-sm" style={{ background: a.color }} />
                  <span className="text-foreground/90">{a.name}</span>
                </span>
                <span className="font-mono text-foreground num">{a.value}%</span>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

function Mini({ label, value, pos }: { label: string; value: string; pos?: boolean }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className={`font-display font-bold mt-1 num ${pos ? "text-success" : "text-foreground"}`}>{value}</p>
    </div>
  );
}
