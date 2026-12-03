import { useMemo, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { price } from "@/lib/format";
import type { Asset } from "@/lib/types";

const CLASS_ORDER = ["Crypto", "Replay test feed", "Forex", "Stocks", "Indices", "Commodities", "Restricted"];

export function AssetPicker({ assets, value, onChange }: { assets: Asset[]; value: string; onChange: (symbol: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");

  const selected = assets.find((asset) => asset.symbol === value);
  const classes = useMemo(() => ["All", ...CLASS_ORDER.filter((name) => assets.some((asset) => asset.assetClass === name))], [assets]);
  const filtered = useMemo(
    () =>
      assets.filter((asset) => {
        const matchesClass = filter === "All" || asset.assetClass === filter;
        const text = `${asset.symbol} ${asset.name} ${asset.assetClass}`.toLowerCase();
        return matchesClass && text.includes(query.trim().toLowerCase());
      }),
    [assets, filter, query],
  );

  const groups = CLASS_ORDER.map((name) => ({ name, items: filtered.filter((asset) => asset.assetClass === name) })).filter((group) => group.items.length);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-11 w-full justify-between gap-2 px-3 sm:w-auto" aria-label="Choose trading asset">
          <span className="flex items-center gap-2">
            <span className="font-semibold">{selected?.symbol ?? "Select asset"}</span>
            {selected ? <span className="text-xs text-muted-foreground">{selected.name}</span> : null}
            {selected && !selected.tradable ? <span className="text-[10px] font-medium uppercase text-warning">unavailable</span> : null}
          </span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-lg gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-border px-4 py-3">
          <DialogTitle className="text-base">Choose an asset</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 border-b border-border px-4 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search symbol or name"
              className="h-10 pl-9"
              aria-label="Search assets"
            />
          </div>
          <div className="scrollbar-thin flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Asset classes">
            {classes.map((name) => (
              <button
                key={name}
                role="tab"
                aria-selected={filter === name}
                onClick={() => setFilter(name)}
                className={cn(
                  "whitespace-nowrap rounded-full border px-2.5 py-1 text-xs",
                  filter === name ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="scrollbar-thin max-h-[52vh] overflow-y-auto px-2 py-2">
          {groups.length === 0 ? <p className="px-3 py-8 text-center text-sm text-muted-foreground">No assets match “{query}”.</p> : null}
          {groups.map((group) => (
            <div key={group.name} className="mb-2">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">{group.name}</p>
              {group.items.map((asset) => {
                const active = asset.symbol === value;
                return (
                  <button
                    key={asset.symbol}
                    disabled={!asset.tradable}
                    onClick={() => {
                      onChange(asset.symbol);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm",
                      asset.tradable ? "hover:bg-muted/60" : "cursor-not-allowed opacity-55",
                      active && "bg-primary/10",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="w-16 shrink-0 font-medium">{asset.symbol}</span>
                      <span className="truncate text-xs text-muted-foreground">{asset.name}</span>
                      {!asset.tradable ? <span className="shrink-0 rounded border border-border px-1 py-0.5 text-[9px] uppercase text-muted-foreground">unavailable</span> : null}
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="figure text-xs text-muted-foreground">{asset.price ? `$${price(asset.price)}` : "—"}</span>
                      {active ? <Check className="h-3.5 w-3.5 text-primary" aria-hidden /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
