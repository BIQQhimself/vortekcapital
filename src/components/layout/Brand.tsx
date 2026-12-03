import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

type MarkProps = { className?: string; animated?: boolean; title?: string };

export function BrandMark({ className, animated = false, title = "Vortek Capital symbol" }: MarkProps) {
  return (
    <svg viewBox="0 0 48 48" className={cn("h-8 w-8 shrink-0", className)} role="img" aria-label={title}>
      <path d="M5 11h7.2L19 33l6.8-22H33L22 41h-6L5 11Z" fill="hsl(var(--primary))" />
      <g className={animated ? "animate-vortex" : undefined} style={{ transformOrigin: "37.5px 18.5px" }}>
        <path d="M37.5 9a9.5 9.5 0 0 1 0 19" stroke="hsl(var(--platinum))" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path d="M40 12.5a6 6 0 0 1 0 12" stroke="hsl(var(--primary))" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.7" />
      </g>
      <circle cx="37.5" cy="9" r="2.1" fill="hsl(var(--platinum))" />
    </svg>
  );
}

export function BrandLoader({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)} role="status" aria-live="polite">
      <BrandMark animated className="h-6 w-6" title="Loading" />
      <span className="text-xs text-muted-foreground">{label}</span>
    </span>
  );
}

export function Brand({ compact = false, to = "/", className }: { compact?: boolean; to?: string; className?: string }) {
  return (
    <Link to={to} className={cn("group inline-flex items-center gap-2.5", className)} aria-label="Vortek Capital home">
      <BrandMark className="transition-transform duration-300 group-hover:scale-105" />
      {compact ? null : (
        <span className="leading-none">
          <span className="font-display block text-[15px] font-semibold tracking-[0.16em] text-foreground">VORTEK</span>
          <span className="mt-1 block text-[8px] font-medium uppercase tracking-[0.46em] text-muted-foreground">Capital</span>
        </span>
      )}
    </Link>
  );
}
