import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpRight, CandlestickChart, Layers, Wallet } from "lucide-react";
import { SimulatedTag } from "@/components/common/Primitives";
import { cn } from "@/lib/utils";

type Tab = "trade" | "plans" | "wallet";

const assets = [
  { symbol: "BTC", name: "Bitcoin", base: 59000 },
  { symbol: "ETH", name: "Ethereum", base: 1650 },
  { symbol: "SOL", name: "Solana", base: 71 },
];

const planPreviews = [
  { name: "Neural Compute Frontier", theme: "AI", n: 1 },
  { name: "Semiconductor Cycle", theme: "Technology", n: 4 },
  { name: "Bitcoin Treasury Strategy", theme: "Crypto", n: 8 },
];

const ladderMinimum = (n: number) => Math.round(500 * Math.pow(1.119, n - 1) * 100) / 100;

function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

function buildSeries(base: number, seed: number) {
  const random = seeded(seed);
  const candles: { o: number; h: number; l: number; c: number }[] = [];
  let price = base;
  for (let index = 0; index < 44; index += 1) {
    const drift = (random() - 0.48) * base * 0.012;
    const open = price;
    const close = Math.max(base * 0.6, open + drift);
    const high = Math.max(open, close) + random() * base * 0.004;
    const low = Math.min(open, close) - random() * base * 0.004;
    candles.push({ o: open, h: high, l: low, c: close });
    price = close;
  }
  return candles;
}

function PreviewChart({ symbol, base }: { symbol: string; base: number }) {
  const series = useMemo(() => buildSeries(base, symbol.charCodeAt(0) * 97 + symbol.length * 13), [symbol, base]);
  const width = 460;
  const height = 190;
  const max = Math.max(...series.map((candle) => candle.h));
  const min = Math.min(...series.map((candle) => candle.l));
  const y = (value: number) => 12 + (1 - (value - min) / (max - min || 1)) * (height - 30);
  const step = width / series.length;
  const last = series[series.length - 1];
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label={`Illustrative ${symbol} candle chart, not live market data`}>
        <defs>
          <linearGradient id="preview-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.18" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line key={ratio} x1="0" x2={width} y1={height * ratio} y2={height * ratio} stroke="hsl(var(--border) / 0.5)" strokeDasharray="3 6" />
        ))}
        <polygon
          points={`0,${height} ${series.map((candle, index) => `${(index + 0.5) * step},${y(candle.c)}`).join(" ")} ${width},${height}`}
          fill="url(#preview-fade)"
        />
        {series.map((candle, index) => {
          const up = candle.c >= candle.o;
          const color = up ? "hsl(var(--success))" : "hsl(var(--destructive))";
          const top = y(Math.max(candle.o, candle.c));
          const bottom = y(Math.min(candle.o, candle.c));
          return (
            <g key={index}>
              <line x1={(index + 0.5) * step} x2={(index + 0.5) * step} y1={y(candle.h)} y2={y(candle.l)} stroke={color} strokeWidth={1} opacity={0.7} />
              <rect x={index * step + step * 0.22} y={top} width={Math.max(1.4, step * 0.56)} height={Math.max(1.4, bottom - top)} rx={0.6} fill={color} opacity={up ? 0.95 : 0.8} />
            </g>
          );
        })}
        <line x1="0" x2={width} y1={y(last.c)} y2={y(last.c)} stroke="hsl(var(--primary))" strokeDasharray="4 4" strokeWidth="1" />
      </svg>
      <span className="absolute right-0 top-0 rounded-md border border-border/70 bg-background/70 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-muted-foreground">
        Illustrative
      </span>
    </div>
  );
}

export function TerminalPreview() {
  const [tab, setTab] = useState<Tab>("trade");
  const [symbol, setSymbol] = useState("BTC");
  const asset = assets.find((entry) => entry.symbol === symbol) ?? assets[0];

  return (
    <div className="panel relative overflow-hidden">
      <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl" aria-hidden />
      <div className="relative flex items-center justify-between border-b border-border/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md border border-primary/30 bg-primary/10">
            <CandlestickChart className="h-3.5 w-3.5 text-primary" aria-hidden />
          </span>
          <p className="text-xs font-semibold">Vortek terminal</p>
          <SimulatedTag label="Preview" />
        </div>
        <span className="hidden items-center gap-1.5 text-[10px] text-muted-foreground sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden /> Interactive simulation
        </span>
      </div>

      <div className="relative flex gap-1 border-b border-border/80 px-3 pt-2" role="tablist" aria-label="Preview sections">
        {[
          { id: "trade" as Tab, label: "Trade", icon: CandlestickChart },
          { id: "plans" as Tab, label: "Plans", icon: Layers },
          { id: "wallet" as Tab, label: "Wallet", icon: Wallet },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              "flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-xs font-medium transition-colors",
              tab === item.id ? "border-b-2 border-primary text-foreground" : "border-b-2 border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <item.icon className="h-3.5 w-3.5" aria-hidden />
            {item.label}
          </button>
        ))}
      </div>

      <div className="relative p-4">
        {tab === "trade" ? (
          <div key="trade" className="animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1" role="group" aria-label="Illustrative asset">
                {assets.map((entry) => (
                  <button
                    key={entry.symbol}
                    type="button"
                    onClick={() => setSymbol(entry.symbol)}
                    aria-pressed={symbol === entry.symbol}
                    className={cn(
                      "rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
                      symbol === entry.symbol ? "border-primary/50 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {entry.symbol}
                  </button>
                ))}
              </div>
              <p className="figure text-sm font-semibold">
                ${asset.base.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                <span className="ml-1 text-[10px] font-normal text-muted-foreground">illustrative</span>
              </p>
            </div>

            <div className="mt-3 rounded-lg border border-border/70 bg-surface/70 p-2">
              <PreviewChart symbol={asset.symbol} base={asset.base} />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-md border border-border/70 bg-surface px-2.5 py-1.5">
                <p className="text-muted-foreground">Stake</p>
                <p className="figure text-sm font-medium">$25.00</p>
              </div>
              <div className="rounded-md border border-border/70 bg-surface px-2.5 py-1.5">
                <p className="text-muted-foreground">Expiry</p>
                <p className="figure text-sm font-medium">60s</p>
              </div>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link
                to="/auth"
                className="tap-target inline-flex items-center justify-center gap-1.5 rounded-lg bg-success/15 text-sm font-semibold text-success ring-1 ring-inset ring-success/30 transition-colors hover:bg-success/20"
                aria-label="Sign in to place a simulated Up trade"
              >
                <ArrowUp className="h-4 w-4" aria-hidden /> Up
              </Link>
              <Link
                to="/auth"
                className="tap-target inline-flex items-center justify-center gap-1.5 rounded-lg bg-destructive/15 text-sm font-semibold text-destructive ring-1 ring-inset ring-destructive/30 transition-colors hover:bg-destructive/20"
                aria-label="Sign in to place a simulated Down trade"
              >
                <ArrowDown className="h-4 w-4" aria-hidden /> Down
              </Link>
            </div>
            <p className="mt-2.5 text-[10px] leading-relaxed text-muted-foreground">
              Illustrative chart and amounts. Sign in to see labelled quotes and place simulated trades. No live orders are sent.
            </p>
          </div>
        ) : null}

        {tab === "plans" ? (
          <div key="plans" className="animate-fade-in space-y-2">
            {planPreviews.map((plan) => (
              <div key={plan.name} className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-surface px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{plan.name}</p>
                  <p className="text-[10px] text-muted-foreground">{plan.theme} · 30-day test lock</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-muted-foreground">Minimum</p>
                  <p className="figure text-xs font-semibold">${ladderMinimum(plan.n).toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
                </div>
              </div>
            ))}
            <Link to="/auth" className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline">
              Compare all 17 plans <ArrowUpRight className="h-3 w-3" aria-hidden />
            </Link>
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              Minimums follow 500 × 1.119^(n−1), rounded once. This is a deposit ladder, not a return rate. Simulated results can gain or lose.
            </p>
          </div>
        ) : null}

        {tab === "wallet" ? (
          <div key="wallet" className="animate-fade-in space-y-2">
            <div className="rounded-lg border border-border/70 bg-surface px-3 py-3">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Test balance</p>
              <p className="mt-1 text-xs text-muted-foreground">Sign in to view your simulated balance. New accounts start at $0.00.</p>
            </div>
            {[
              { label: "Deposit BTC", hint: "Bitcoin testnet · unique address" },
              { label: "Deposit USDT", hint: "TRON Nile (TRC-20)" },
              { label: "Withdraw USDT", hint: "TRON · manual review" },
            ].map((row) => (
              <Link key={row.label} to="/auth" className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-surface px-3 py-2.5 transition-colors hover:border-primary/40">
                <div>
                  <p className="text-xs font-medium">{row.label}</p>
                  <p className="text-[10px] text-muted-foreground">{row.hint}</p>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
              </Link>
            ))}
            <p className="text-[10px] leading-relaxed text-muted-foreground">Testnet and simulated adapters only. No mainnet funds can enter or leave.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
