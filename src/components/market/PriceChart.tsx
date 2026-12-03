import { useMemo, useRef, useState } from "react";
import type { Candle } from "@/lib/types";
import { price as formatPrice, timeOnly } from "@/lib/format";

type Props = {
  candles: Candle[];
  livePrice?: number | null;
  simulated?: boolean;
  height?: number;
  label: string;
  className?: string;
};

export function PriceChart({ candles, livePrice, simulated = false, height = 300, label, className }: Props) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const model = useMemo(() => {
    if (!candles.length) return null;
    const highs = candles.map((candle) => candle.h);
    const lows = candles.map((candle) => candle.l);
    const max = Math.max(...highs);
    const min = Math.min(...lows);
    const pad = (max - min) * 0.08 || max * 0.01;
    const top = max + pad;
    const bottom = Math.max(0, min - pad);
    const width = 820;
    const plotHeight = height - 28;
    const step = width / candles.length;
    const y = (value: number) => plotHeight - ((value - bottom) / (top - bottom || 1)) * plotHeight;
    const x = (index: number) => index * step + step / 2;
    const gridValues = Array.from({ length: 4 }, (_, index) => bottom + ((top - bottom) / 3) * index);
    return { candles, top, bottom, width, plotHeight, step, x, y, gridValues };
  }, [candles, height]);

  if (!model) {
    return (
      <div className="flex h-[220px] items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
        Chart unavailable for {label}
      </div>
    );
  }

  const { width, plotHeight, step, x, y, gridValues } = model;
  const last = model.candles[model.candles.length - 1];
  const live = livePrice ?? last.c;
  const liveY = y(live);
  const rising = live >= model.candles[0].o;
  const selected = activeIndex !== null ? model.candles[activeIndex] : null;

  const pick = (clientX: number) => {
    const element = containerRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    setActiveIndex(Math.min(model.candles.length - 1, Math.max(0, Math.round(ratio * (model.candles.length - 1)))));
  };

  return (
    <div ref={containerRef} className={className}>
      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full touch-pan-y"
          style={{ height }}
          role="img"
          aria-label={`${label} price chart, ${model.candles.length} candles, last ${formatPrice(live)}${simulated ? ", simulated replay series" : ""}`}
          preserveAspectRatio="none"
          onPointerDown={(event) => pick(event.clientX)}
          onPointerMove={(event) => {
            if (event.pointerType === "mouse") pick(event.clientX);
          }}
          onPointerLeave={() => setActiveIndex(null)}
          onPointerCancel={() => setActiveIndex(null)}
        >
          {gridValues.map((value) => (
            <g key={value}>
              <line x1={0} x2={width} y1={y(value)} y2={y(value)} stroke="hsl(var(--border) / 0.55)" strokeDasharray="3 5" />
              <text x={4} y={y(value) - 4} fontSize="10" fill="hsl(var(--muted-foreground))">
                {formatPrice(value)}
              </text>
            </g>
          ))}

          {model.candles.map((candle, index) => {
            const up = candle.c >= candle.o;
            const color = up ? "hsl(var(--success))" : "hsl(var(--destructive))";
            const bodyTop = y(Math.max(candle.o, candle.c));
            const bodyBottom = y(Math.min(candle.o, candle.c));
            const bodyHeight = Math.max(1.5, bodyBottom - bodyTop);
            return (
              <g key={candle.t}>
                <line x1={x(index)} x2={x(index)} y1={y(candle.h)} y2={y(candle.l)} stroke={color} strokeWidth={Math.max(1, step * 0.12)} opacity={0.85} />
                <rect x={x(index) - step * 0.3} y={bodyTop} width={Math.max(1.5, step * 0.6)} height={bodyHeight} fill={color} opacity={up ? 0.9 : 0.75} rx={0.5} />
              </g>
            );
          })}

          <line x1={0} x2={width} y1={liveY} y2={liveY} stroke="hsl(var(--primary))" strokeWidth={1} strokeDasharray="4 3" />
          <circle cx={width - 6} cy={liveY} r={3} fill="hsl(var(--primary))" />

          {selected && activeIndex !== null ? (
            <g pointerEvents="none">
              <line x1={x(activeIndex)} x2={x(activeIndex)} y1={0} y2={plotHeight} stroke="hsl(var(--platinum) / 0.6)" strokeWidth={1} strokeDasharray="3 3" />
              <circle cx={x(activeIndex)} cy={y(selected.c)} r={3.5} fill="hsl(var(--platinum))" />
            </g>
          ) : null}
        </svg>

        {selected ? (
          <div className="pointer-events-none absolute left-2 top-2 rounded-lg border border-border bg-card/95 px-2.5 py-2 text-[10px] shadow-lg">
            <p className="font-medium text-foreground">{timeOnly(selected.t)}</p>
            <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-muted-foreground">
              <dt>O</dt><dd className="figure text-foreground">{formatPrice(selected.o)}</dd>
              <dt>H</dt><dd className="figure text-foreground">{formatPrice(selected.h)}</dd>
              <dt>L</dt><dd className="figure text-foreground">{formatPrice(selected.l)}</dd>
              <dt>C</dt><dd className="figure text-foreground">{formatPrice(selected.c)}</dd>
            </dl>
            <p className={selected.c >= selected.o ? "mt-1 text-up" : "mt-1 text-down"}>
              {selected.c >= selected.o ? "▲" : "▼"} {Math.abs(((selected.c - selected.o) / selected.o) * 100).toFixed(2)}%
            </p>
          </div>
        ) : null}

        <span className="sr-only" aria-live="polite">
          {selected ? `${timeOnly(selected.t)} open ${formatPrice(selected.o)}, high ${formatPrice(selected.h)}, low ${formatPrice(selected.l)}, close ${formatPrice(selected.c)}` : ""}
        </span>
      </div>

      <div className="mt-1 flex items-center justify-between px-1 text-[10px] text-muted-foreground">
        <span>{timeOnly(model.candles[0].t)}</span>
        <span className="inline-flex items-center gap-1.5">
          {simulated ? <span className="font-medium text-warning">Replay series</span> : <span>5-minute candles · indicative</span>}
          <span aria-hidden>·</span>
          <span>{timeOnly(last.t)}</span>
        </span>
      </div>
      <span className="sr-only" style={{ color: rising ? "hsl(var(--success))" : "hsl(var(--destructive))" }} />
    </div>
  );
}

export function Sparkline({ values, positive }: { values: number[]; positive: boolean }) {
  if (values.length < 2) return <span className="text-xs text-muted-foreground">—</span>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 80;
      const y = 22 - ((value - min) / (max - min || 1)) * 20;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox="0 0 80 24" className="h-6 w-20" aria-hidden preserveAspectRatio="none">
      <polyline points={points} fill="none" stroke={positive ? "hsl(var(--success))" : "hsl(var(--destructive))"} strokeWidth="1.5" />
    </svg>
  );
}
