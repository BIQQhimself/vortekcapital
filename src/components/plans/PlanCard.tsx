import { useState } from "react";
import { ArrowUpRight, ImageOff, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/layout/Brand";
import { usd } from "@/lib/format";
import type { Plan } from "@/lib/types";
import { cn } from "@/lib/utils";

const riskTone: Record<string, string> = {
  Low: "border-success/35 bg-success/10 text-success",
  Moderate: "border-primary/30 bg-primary/10 text-primary",
  High: "border-warning/35 bg-warning/10 text-warning",
  "Very high": "border-destructive/35 bg-destructive/10 text-destructive",
};

export function PlanCard({ plan, onOpen }: { plan: Plan; onOpen: (plan: Plan) => void }) {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_24px_60px_-40px_hsl(var(--primary)/0.6)]">
      <div className="relative h-44 overflow-hidden bg-surface">
        {!imageFailed ? (
          <img
            src={plan.image}
            alt={`Illustrative image for ${plan.name}`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover opacity-90 transition-transform duration-700 group-hover:scale-[1.04]"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-primary/15 via-surface to-[hsl(var(--platinum))]/10">
            <BrandMark className="h-8 w-8 opacity-60" />
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{plan.theme} · illustrative</span>
            <ImageOff className="sr-only" aria-hidden />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/40 to-transparent" aria-hidden />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <span className="rounded-full border border-border/70 bg-background/70 px-2 py-0.5 text-[10px] uppercase tracking-wider text-platinum backdrop-blur">
            {plan.theme}
          </span>
        </div>
        <span className="absolute right-3 top-3 font-display text-[11px] font-semibold text-muted-foreground/80">
          {String(plan.id).padStart(2, "0")}
        </span>
        <span className="absolute bottom-2 left-3 text-[9px] uppercase tracking-wider text-muted-foreground/80">Illustrative image</span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-[15px] font-semibold leading-snug">{plan.name}</h3>
          <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium", riskTone[plan.risk])}>{plan.risk}</span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{plan.summary}</p>

        <dl className="mt-4 grid grid-cols-3 divide-x divide-border/70 rounded-lg border border-border/70 bg-surface/60 py-2.5 text-xs">
          <div className="px-3">
            <dt className="text-[9px] uppercase tracking-wider text-muted-foreground">Minimum</dt>
            <dd className="figure mt-0.5 font-semibold">{usd(plan.minUsd)}</dd>
          </div>
          <div className="px-3">
            <dt className="text-[9px] uppercase tracking-wider text-muted-foreground">Term</dt>
            <dd className="figure mt-0.5 font-semibold">{plan.termDays}d</dd>
          </div>
          <div className="px-3">
            <dt className="text-[9px] uppercase tracking-wider text-muted-foreground">Sim. range</dt>
            <dd className="figure mt-0.5 font-semibold">±{(plan.volatilityBps / 100).toFixed(1)}%</dd>
          </div>
        </dl>

        <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
          <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" aria-hidden /> {plan.exitRule}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <span className="rounded-full border border-border px-2 py-0.5 text-[9px] uppercase tracking-wider text-muted-foreground">Simulated results</span>
          <Button size="sm" onClick={() => onOpen(plan)} data-testid={`open-plan-${plan.id}`} className="group/button">
            Open plan <ArrowUpRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover/button:translate-x-0.5" aria-hidden />
          </Button>
        </div>
        <p className="mt-2 text-[9px] text-muted-foreground/70">
          {plan.imageCredit} · {plan.imageLicense}
        </p>
      </div>
    </article>
  );
}
