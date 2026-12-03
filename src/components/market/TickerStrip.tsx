import { Link } from "react-router-dom";
import { ChangeBadge } from "@/components/common/Primitives";
import { price } from "@/lib/format";
import type { Quote } from "@/lib/types";
import { cn } from "@/lib/utils";

export function TickerStrip({ quotes, className }: { quotes: Quote[]; className?: string }) {
  if (!quotes.length) {
    return <div className={cn("h-11 animate-pulse rounded-lg border border-border bg-muted/30", className)} aria-hidden />;
  }
  return (
    <div className={cn("scrollbar-thin -mx-1 flex gap-1 overflow-x-auto px-1", className)} role="list" aria-label="Market ticker">
      {quotes.map((quote) => (
        <Link
          key={quote.symbol}
          to={`/binary-trading?symbol=${encodeURIComponent(quote.symbol)}`}
          role="listitem"
          className="group flex min-w-[142px] items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 transition-colors hover:border-primary/40"
        >
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-xs font-semibold">
              {quote.symbol}
              {quote.simulated ? <span className="text-[9px] font-medium uppercase text-warning">sim</span> : null}
            </p>
            <p className="figure text-[11px] text-muted-foreground">{quote.price ? `$${price(quote.price)}` : "—"}</p>
          </div>
          <ChangeBadge value={quote.changePct} />
        </Link>
      ))}
    </div>
  );
}
