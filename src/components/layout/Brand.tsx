import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-7 w-7", className)} role="img" aria-label="Vortek Capital mark">
      <rect x="1" y="1" width="30" height="30" rx="9" fill="hsl(var(--primary) / 0.14)" stroke="hsl(var(--primary) / 0.5)" />
      <path d="M9 10.5h4.1l2.9 8.2 2.9-8.2H23L17.7 23h-3.4L9 10.5Z" fill="hsl(var(--primary))" />
      <circle cx="23.5" cy="9.5" r="1.6" fill="hsl(var(--accent))" />
    </svg>
  );
}

export function Brand({ compact = false, to = "/" }: { compact?: boolean; to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label="Vortek Capital home">
      <BrandMark />
      {compact ? null : (
        <span className="leading-none">
          <span className="block text-[15px] font-semibold tracking-[0.08em] text-foreground">VORTEK</span>
          <span className="block text-[9px] font-medium uppercase tracking-[0.32em] text-muted-foreground">Capital</span>
        </span>
      )}
    </Link>
  );
}
