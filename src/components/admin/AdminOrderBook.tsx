import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Activity, ArrowUp, ArrowDown, Radio, Layers } from "lucide-react";

interface OrderRow {
  price: number;
  size: number;
  total: number;
}

const PAIRS = [
  { id: "bitcoin", symbol: "BTC/USDT" },
  { id: "ethereum", symbol: "ETH/USDT" },
  { id: "binancecoin", symbol: "BNB/USDT" },
  { id: "solana", symbol: "SOL/USDT" },
  { id: "ripple", symbol: "XRP/USDT" },
];

function buildBook(mark: number, side: "bid" | "ask"): OrderRow[] {
  const rows: OrderRow[] = [];
  let total = 0;
  for (let i = 0; i < 12; i++) {
    const delta = (i + 1) * (mark * 0.0006 + Math.random() * mark * 0.0002);
    const price = side === "bid" ? mark - delta : mark + delta;
    const size = +(Math.random() * 4 + 0.05).toFixed(4);
    total = +(total + size).toFixed(4);
    rows.push({ price, size, total });
  }
  return rows;
}

export function AdminOrderBook() {
  const [pairId, setPairId] = useState("bitcoin");
  const [mark, setMark] = useState<number>(0);
  const [change24, setChange24] = useState<number>(0);
  const [bids, setBids] = useState<OrderRow[]>([]);
  const [asks, setAsks] = useState<OrderRow[]>([]);
  const [autoMatch, setAutoMatch] = useState(true);
  const [tape, setTape] = useState<{ side: "buy" | "sell"; price: number; size: number; t: number }[]>([]);

  const pair = useMemo(() => PAIRS.find((p) => p.id === pairId)!, [pairId]);

  useEffect(() => {
    let stop = false;
    const fetchMark = async () => {
      try {
        const res = await fetch(
          `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${pairId}`
        );
        const data = await res.json();
        if (stop || !data?.[0]) return;
        setMark(data[0].current_price);
        setChange24(data[0].price_change_percentage_24h);
      } catch {}
    };
    fetchMark();
    const t = setInterval(fetchMark, 15000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [pairId]);

  useEffect(() => {
    if (!mark) return;
    setBids(buildBook(mark, "bid"));
    setAsks(buildBook(mark, "ask").reverse());
    const i = setInterval(() => {
      setBids(buildBook(mark + (Math.random() - 0.5) * mark * 0.0005, "bid"));
      setAsks(buildBook(mark + (Math.random() - 0.5) * mark * 0.0005, "ask").reverse());
      // tape
      const side: "buy" | "sell" = Math.random() > 0.5 ? "buy" : "sell";
      const size = +(Math.random() * 2.5 + 0.01).toFixed(4);
      const price = +(mark + (Math.random() - 0.5) * mark * 0.0004).toFixed(2);
      setTape((prev) => [{ side, price, size, t: Date.now() }, ...prev].slice(0, 18));
    }, 1500);
    return () => clearInterval(i);
  }, [mark]);

  const bestBid = bids[0]?.price ?? 0;
  const bestAsk = asks[asks.length - 1]?.price ?? 0;
  const spread = bestAsk - bestBid;
  const spreadBps = mark ? (spread / mark) * 10000 : 0;
  const maxTotal = Math.max(
    bids.reduce((a, b) => Math.max(a, b.total), 0),
    asks.reduce((a, b) => Math.max(a, b.total), 0)
  );

  const fmt = (n: number, d = 2) => n.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });

  return (
    <Card className="prestige-card kinetic-glass overflow-hidden">
      <CardHeader className="pb-3 border-b border-border/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-3 text-foreground">
            <div className="relative">
              <Layers className="h-5 w-5 text-accent" />
            </div>
            <div>
              <span className="eyebrow">Exchange ops · Order book</span>
              <p className="text-base font-display font-bold tracking-tight mt-0.5">Live depth · {pair.symbol}</p>
            </div>
          </CardTitle>
          <div className="flex items-center gap-2">
            <Select value={pairId} onValueChange={setPairId}>
              <SelectTrigger className="w-[160px] h-9 bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAIRS.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.symbol}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant={autoMatch ? "default" : "outline"}
              onClick={() => setAutoMatch((v) => !v)}
              className={autoMatch ? "bg-gradient-gold text-accent-foreground" : ""}
            >
              <Activity className="h-3.5 w-3.5 mr-1" />
              Auto-match {autoMatch ? "ON" : "OFF"}
            </Button>
          </div>
        </div>

        {/* Mark stat strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3">
          <Stat label="Mark price" value={`$${fmt(mark)}`} accent="gold" />
          <Stat
            label="24h change"
            value={`${change24 >= 0 ? "+" : ""}${change24.toFixed(2)}%`}
            accent={change24 >= 0 ? "emerald" : "destructive"}
          />
          <Stat label="Best bid / ask" value={`$${fmt(bestBid)} · $${fmt(bestAsk)}`} accent="neutral" />
          <Stat label="Spread (bps)" value={spreadBps.toFixed(2)} accent="neutral" />
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="grid lg:grid-cols-3 gap-0">
          {/* Asks */}
          <div className="border-r border-border/40">
            <BookHeader />
            <div className="divide-y divide-border/30">
              {asks.map((r, i) => (
                <BookRow key={`a-${i}`} row={r} maxTotal={maxTotal} side="ask" />
              ))}
            </div>
          </div>

          {/* Mid panel */}
          <div className="flex flex-col items-center justify-center py-6 px-4 bg-gradient-emerald border-r border-border/40">
            <span className="eyebrow">Last mark</span>
            <p className={`text-3xl md:text-4xl font-display font-bold num mt-1 ${change24 >= 0 ? "text-success" : "text-destructive"}`}>
              ${fmt(mark)}
            </p>
            <div className="mt-2 flex items-center gap-2 text-xs">
              <Radio className="h-3 w-3 text-accent animate-pulse" />
              <span className="text-muted-foreground">{autoMatch ? "Engine matching live" : "Manual review mode"}</span>
            </div>
            <div className="mt-4 w-full max-w-[220px] grid grid-cols-2 gap-2">
              <Button size="sm" className="bg-success/90 hover:bg-success text-success-foreground gap-1">
                <ArrowUp className="h-3.5 w-3.5" /> Buy mid
              </Button>
              <Button size="sm" variant="destructive" className="gap-1">
                <ArrowDown className="h-3.5 w-3.5" /> Sell mid
              </Button>
            </div>
          </div>

          {/* Bids */}
          <div>
            <BookHeader />
            <div className="divide-y divide-border/30">
              {bids.map((r, i) => (
                <BookRow key={`b-${i}`} row={r} maxTotal={maxTotal} side="bid" />
              ))}
            </div>
          </div>
        </div>

        {/* Time and sales tape */}
        <div className="border-t border-border/40 p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="eyebrow">Time & sales</span>
            <Badge variant="outline" className="text-[10px] border-accent/40 text-accent">
              {tape.length} prints
            </Badge>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums max-h-44 overflow-y-auto">
            {tape.map((p, i) => (
              <div
                key={i}
                className={`flex items-center justify-between rounded-md px-2 py-1 ${
                  p.side === "buy"
                    ? "bg-success/10 text-success"
                    : "bg-destructive/10 text-destructive"
                }`}
              >
                <span>{p.side === "buy" ? "▲" : "▼"} ${fmt(p.price)}</span>
                <span className="text-muted-foreground">{p.size.toFixed(3)}</span>
              </div>
            ))}
            {tape.length === 0 && (
              <p className="text-muted-foreground text-xs col-span-3 text-center py-3">Waiting for prints…</p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function BookHeader() {
  return (
    <div className="grid grid-cols-3 px-3 py-2 text-[10px] uppercase tracking-widest text-muted-foreground border-b border-border/40">
      <span>Price</span>
      <span className="text-right">Size</span>
      <span className="text-right">Total</span>
    </div>
  );
}

function BookRow({ row, maxTotal, side }: { row: OrderRow; maxTotal: number; side: "bid" | "ask" }) {
  const pct = maxTotal ? (row.total / maxTotal) * 100 : 0;
  return (
    <div className="relative grid grid-cols-3 px-3 py-1.5 text-[11px] font-mono tabular-nums hover:bg-secondary/40 transition-colors">
      <div
        className={`absolute inset-y-0 right-0 ${side === "bid" ? "bg-success/10" : "bg-destructive/10"}`}
        style={{ width: `${pct}%` }}
      />
      <span className={`relative ${side === "bid" ? "text-success" : "text-destructive"}`}>
        ${row.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
      </span>
      <span className="relative text-right text-foreground">{row.size.toFixed(4)}</span>
      <span className="relative text-right text-muted-foreground">{row.total.toFixed(4)}</span>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent: "gold" | "emerald" | "destructive" | "neutral" }) {
  const color =
    accent === "gold"
      ? "text-accent"
      : accent === "emerald"
      ? "text-success"
      : accent === "destructive"
      ? "text-destructive"
      : "text-foreground";
  return (
    <div className="rounded-lg border border-border/50 bg-background/40 px-3 py-2">
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className={`mt-0.5 font-mono tabular-nums text-sm font-bold ${color}`}>{value}</p>
    </div>
  );
}
