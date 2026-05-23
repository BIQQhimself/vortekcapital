import { ReactNode } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

interface StatTileProps {
  label: string;
  value: string;
  delta?: number;
  hint?: string;
  icon?: ReactNode;
  accent?: "emerald" | "gold" | "danger" | "neutral";
}

export function StatTile({ label, value, delta, hint, icon, accent = "neutral" }: StatTileProps) {
  const up = (delta ?? 0) >= 0;
  return (
    <div className="prestige-card p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
        {icon && (
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
            accent === "gold" ? "bg-accent/15 text-accent" :
            accent === "danger" ? "bg-destructive/15 text-destructive" :
            accent === "emerald" ? "bg-primary/15 text-primary-glow" :
            "bg-secondary text-muted-foreground"
          }`}>
            {icon}
          </div>
        )}
      </div>
      <p className="font-display font-bold text-2xl text-foreground num">{value}</p>
      <div className="flex items-center justify-between">
        {typeof delta === "number" ? (
          <span className={`text-xs font-semibold inline-flex items-center gap-1 ${up ? "text-success" : "text-destructive"}`}>
            {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {Math.abs(delta).toFixed(2)}%
          </span>
        ) : <span />}
        {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
      </div>
    </div>
  );
}
