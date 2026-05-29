import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { Activity, ArrowDown, ArrowUp } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { Stagger, StaggerItem } from "@/components/motion/Stagger";

function genCandles(base = 67400) {
  return Array.from({ length: 60 }, (_, i) => ({
    i,
    v: base + Math.sin(i / 4) * 350 + Math.cos(i / 9) * 220 + i * 8 + (Math.random() - 0.5) * 40,
  }));
}

interface OrderRow {
  price: number;
  size: number;
  total: number;
}

function genBook(mid: number, side: "ask" | "bid"): OrderRow[] {
  let total = 0;
  return Array.from({ length: 9 }, (_, i) => {
    const offset = (i + 1) * (side === "ask" ? 1.2 : -1.2);
    const price = mid + offset;
    const size = +(Math.random() * 2.4 + 0.15).toFixed(3);
    total += size;
    return { price, size, total: +total.toFixed(3) };
  });
}

export function TradingTerminalMock() {
  const [data, setData] = useState(() => genCandles());
  const mid = useMemo(() => data[data.length - 1].v, [data]);
  const [asks, setAsks] = useState<OrderRow[]>(() => genBook(mid, "ask"));
  const [bids, setBids] = useState<OrderRow[]>(() => genBook(mid, "bid"));
  const [trades, setTrades] = useState<{ id: number; price: number; size: number; side: "buy" | "sell"; t: string }[]>(
    () =>
      Array.from({ length: 8 }, (_, i) => ({
        id: i,
        price: mid + (Math.random() - 0.5) * 5,
        size: +(Math.random() * 1.5 + 0.05).toFixed(3),
        side: Math.random() > 0.5 ? "buy" : "sell",
        t: new Date(Date.now() - i * 4000).toLocaleTimeString().slice(0, 8),
      }))
  );

  useEffect(() => {
    const t = setInterval(() => {
      setData((d) => {
        const last = d[d.length - 1].v;
        const next = last + (Math.random() - 0.5) * 80;
        return [...d.slice(1), { i: d[d.length - 1].i + 1, v: next }];
      });
      setAsks(genBook(mid, "ask"));
      setBids(genBook(mid, "bid"));
      setTrades((tr) => [
        {
          id: Date.now(),
          price: mid + (Math.random() - 0.5) * 5,
          size: +(Math.random() * 1.5 + 0.05).toFixed(3),
          side: Math.random() > 0.5 ? "buy" : "sell",
          t: new Date().toLocaleTimeString().slice(0, 8),
        },
        ...tr.slice(0, 9),
      ]);
    }, 1800);
    return () => clearInterval(t);
  }, [mid]);

  const change = ((data[data.length - 1].v - data[0].v) / data[0].v) * 100;
  const up = change >= 0;

  return (
    <section className="container-prestige py-16">
      <Reveal>
        <div className="flex items-end justify-between mb-8 flex-wrap gap-4">
          <div>
            <span className="eyebrow">Trading terminal</span>
            <h2 className="font-display font-bold text-2xl sm:text-3xl mt-2">A real exchange-grade workstation.</h2>
          </div>
          <p className="text-sm text-muted-foreground max-w-sm">
            Live order book, recent trades and pro charts — wired the way actual desks operate.
          </p>
        </div>
      </Reveal>

      <Reveal className="prestige-card overflow-hidden" y={30}>
        <div className="grid lg:grid-cols-[1fr,300px,260px] divide-y lg:divide-y-0 lg:divide-x divide-border/60">
          {/* Chart panel */}
          <div className="p-5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div>
                  <p className="font-display font-bold text-lg">BTC/USDT</p>
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Spot · Vortek</p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-accent/30 bg-accent/10 text-[10px] font-bold uppercase tracking-widest text-accent">
                  <Activity className="h-3 w-3" /> Live
                </span>
              </div>
              <div className="text-right">
                <p className="font-display font-bold text-2xl num">
                  ${mid.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </p>
                <p className={`text-xs font-semibold ${up ? "text-success" : "text-destructive"}`}>
                  {up ? "▲" : "▼"} {Math.abs(change).toFixed(2)}%
                </p>
              </div>
            </div>

            <div className="h-72 mt-4 -mx-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data}>
                  <defs>
                    <linearGradient id="termGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--accent))" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="i" hide />
                  <YAxis domain={["auto", "auto"]} hide />
                  <Area
                    type="monotone"
                    dataKey="v"
                    stroke="hsl(var(--accent))"
                    strokeWidth={2}
                    fill="url(#termGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-4 gap-3 mt-4 pt-4 border-t border-border/60 text-xs">
              <Stat label="24h vol" value="$48.2B" />
              <Stat label="24h high" value={`$${(mid + 480).toFixed(2)}`} />
              <Stat label="24h low" value={`$${(mid - 520).toFixed(2)}`} />
              <Stat label="Spread" value="0.02%" />
            </div>
          </div>

          {/* Order book */}
          <div className="p-5">
            <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Order book</p>
            <div className="grid grid-cols-3 text-[10px] uppercase tracking-widest text-muted-foreground mt-3 mb-1.5">
              <span>Price</span>
              <span className="text-right">Size</span>
              <span className="text-right">Total</span>
            </div>
            <Stagger className="space-y-0.5" stagger={0.03}>
              {asks
                .slice()
                .reverse()
                .map((r, idx) => (
                  <StaggerItem key={`ask-${idx}`} className="relative">
                    <BookRow row={r} side="ask" />
                  </StaggerItem>
                ))}
            </Stagger>

            <div className="my-3 py-2 border-y border-border/60 text-center">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Mid</p>
              <p className="font-display font-bold text-lg num text-accent">
                ${mid.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </p>
            </div>

            <Stagger className="space-y-0.5" stagger={0.03}>
              {bids.map((r, idx) => (
                <StaggerItem key={`bid-${idx}`} className="relative">
                  <BookRow row={r} side="bid" />
                </StaggerItem>
              ))}
            </Stagger>
          </div>

          {/* Recent trades */}
          <div className="p-5">
            <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Recent trades</p>
            <div className="grid grid-cols-3 text-[10px] uppercase tracking-widest text-muted-foreground mt-3 mb-1.5">
              <span>Price</span>
              <span className="text-right">Size</span>
              <span className="text-right">Time</span>
            </div>
            <div className="space-y-0.5">
              <AnimatePresence initial={false}>
                {trades.map((tr) => (
                  <motion.div
                    key={tr.id}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="grid grid-cols-3 text-xs py-1 font-mono items-center"
                  >
                    <span className={`flex items-center gap-1 ${tr.side === "buy" ? "text-success" : "text-destructive"}`}>
                      {tr.side === "buy" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                      {tr.price.toFixed(2)}
                    </span>
                    <span className="text-right text-foreground">{tr.size.toFixed(3)}</span>
                    <span className="text-right text-muted-foreground">{tr.t}</span>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function BookRow({ row, side }: { row: OrderRow; side: "ask" | "bid" }) {
  const color = side === "ask" ? "hsl(var(--destructive))" : "hsl(var(--success))";
  const depth = Math.min(100, (row.total / 12) * 100);
  return (
    <div className="relative grid grid-cols-3 text-xs py-0.5 font-mono items-center">
      <div
        className="absolute inset-y-0 right-0 opacity-15 rounded-sm"
        style={{ width: `${depth}%`, background: color }}
      />
      <span className="relative" style={{ color }}>
        {row.price.toFixed(2)}
      </span>
      <span className="relative text-right text-foreground">{row.size.toFixed(3)}</span>
      <span className="relative text-right text-muted-foreground">{row.total.toFixed(2)}</span>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="font-display font-bold text-foreground num mt-1">{value}</p>
    </div>
  );
}
