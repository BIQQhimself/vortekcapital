import { useState } from "react";
import { ArrowRight, ImageOff, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
    <article className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div className="relative h-40 overflow-hidden bg-gradient-to-br from-primary/20 via-surface to-accent/10">
        {!imageFailed ? (
          <img
            src={plan.image}
            alt={`Illustrative image for ${plan.name}`}
            loading="lazy"
            className="h-full w-full object-cover opacity-90 transition-transform duration-500 group-hover:scale-[1.03]"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <ImageOff className="h-6 w-6" aria-hidden />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/20 to-transparent" aria-hidden />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <span className="rounded border border-border/80 bg-background/70 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground backdrop-blur">
            {plan.theme}
          </span>
        </div>
        <span className="absolute bottom-2 right-3 text-[9px] text-muted-foreground/80">Illustrative image</span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold leading-snug">{plan.name}</h3>
          <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium", riskTone[plan.risk])}>{plan.risk}</span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{plan.summary}</p>

        <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-3 text-xs">
          <div>
            <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Minimum</dt>
            <dd className="figure mt-0.5 font-semibold">{usd(plan.minUsd)}</dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Term</dt>
            <dd className="figure mt-0.5 font-semibold">{plan.termDays} days</dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Test daily range</dt>
            <dd className="figure mt-0.5 font-semibold">±{(plan.volatilityBps / 100).toFixed(1)}%</dd>
          </div>
        </dl>

        <p className="mt-3 flex items-start gap-1.5 text-[11px] text-muted-foreground">
          <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" aria-hidden /> {plan.exitRule}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <Badge variant="outline" className="text-[10px] font-normal text-muted-foreground">
            Simulated results
          </Badge>
          <Button size="sm" onClick={() => onOpen(plan)} data-testid={`open-plan-${plan.id}`}>
            Open plan <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
          </Button>
        </div>
        <p className="mt-2 text-[9px] text-muted-foreground/70">
          {plan.imageCredit} · {plan.imageLicense}
        </p>
      </div>
    </article>
  );
}
