import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ChevronDown, Layers, TrendingDown, TrendingUp } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import type { Position } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingPanel } from "@/components/common/States";
import { Money, SimulatedTag, StatusPill } from "@/components/common/Primitives";
import { dateOnly, dateTime, usd } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function Positions() {
  const positions = useQuery({ queryKey: ["positions"], queryFn: () => api.get<{ positions: Position[] }>("/api/positions"), refetchInterval: 30_000 });
  const [expanded, setExpanded] = useState<string | null>(null);

  if (positions.isLoading) return <LoadingPanel label="Loading positions" rows={4} />;
  if (positions.isError) return <ErrorState message="Positions could not load." onRetry={() => positions.refetch()} />;

  const list = positions.data?.positions ?? [];
  const active = list.filter((position) => position.status === "active");
  const locked = active.reduce((sum, position) => sum + position.principalUsd, 0);
  const gains = list.reduce((sum, position) => sum + position.creditedGainsUsd, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Locked test capital</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">My positions</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Daily results are simulated, post every 24 hours and can be negative. The principal stays locked for 30 days and is released at maturity.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/plans">Compare plans</Link>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Active plans", value: String(active.length), hint: "Currently locked" },
          { label: "Locked principal", value: usd(locked), hint: "Released at maturity" },
          { label: "Net credited gains", value: usd(gains), hint: "Withdrawable before maturity" },
        ].map((item) => (
          <div key={item.label} className="panel px-4 py-3">
            <p className="muted-label">{item.label}</p>
            <p className="figure mt-1 text-xl font-semibold">{item.value}</p>
            <p className="text-[11px] text-muted-foreground">{item.hint}</p>
          </div>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState
          title="No plan positions yet"
          description="Open a plan to see daily simulated results and maturity progress here."
          icon={Layers}
          action={
            <Button asChild size="sm">
              <Link to="/plans">Compare plans</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {list.map((position) => {
            const progress = Math.min(100, Math.round((position.daysElapsed / position.termDays) * 100));
            const open = expanded === position.id;
            return (
              <section key={position.id} className="panel">
                <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold">{position.planName}</h2>
                      <StatusPill status={position.status} />
                      <SimulatedTag label="Simulated" />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {position.theme} · opened {dateOnly(position.openedAt)} · matures {dateOnly(position.maturesAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="muted-label">Principal</p>
                    <Money value={position.principalUsd} className="text-lg font-semibold" />
                  </div>
                </div>

                <div className="grid gap-4 px-4 pb-4 sm:grid-cols-[1.2fr_1fr] sm:px-5">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">
                        Day {position.daysElapsed} of {position.termDays}
                      </span>
                      <span className="figure text-muted-foreground">{progress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Plan term progress">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      {position.status === "active" ? `Next simulated posting ${dateTime(position.nextPostAt)}` : `Principal released ${dateOnly(position.releasedAt)}`}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2">
                    <div>
                      <p className="text-[11px] text-muted-foreground">Credited gains</p>
                      <p className={cn("figure text-sm font-semibold", position.creditedGainsUsd >= 0 ? "text-up" : "text-down")}>
                        {position.creditedGainsUsd >= 0 ? "+" : "−"}${Math.abs(position.creditedGainsUsd).toFixed(2)}
                      </p>
                    </div>
                    <span className="text-[10px] text-muted-foreground">withdrawable</span>
                  </div>
                </div>

                <div className="border-t border-border px-4 py-2.5 sm:px-5">
                  <button
                    className="flex w-full items-center justify-between text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => setExpanded(open ? null : position.id)}
                    aria-expanded={open}
                  >
                    <span>Performance log · {position.performance.length} entries</span>
                    <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden />
                  </button>
                  {open ? (
                    position.performance.length === 0 ? (
                      <p className="py-3 text-xs text-muted-foreground">No daily entries yet. The first posts 24 hours after opening.</p>
                    ) : (
                      <ul className="mt-2 divide-y divide-border/60">
                        {[...position.performance].reverse().map((entry) => (
                          <li key={entry.day} className="flex items-center justify-between gap-3 py-2 text-xs">
                            <span className="flex items-center gap-1.5 text-muted-foreground">
                              {entry.pnlUsd >= 0 ? <TrendingUp className="h-3 w-3 text-up" aria-hidden /> : <TrendingDown className="h-3 w-3 text-down" aria-hidden />}
                              Day {entry.day} · {dateTime(entry.postedAt)}
                            </span>
                            <span className={cn("figure", entry.pnlUsd >= 0 ? "text-up" : "text-down")}>
                              {entry.pnlUsd >= 0 ? "+" : "−"}${Math.abs(entry.pnlUsd).toFixed(2)}
                              <span className="ml-2 text-muted-foreground">credited ${entry.creditedUsd.toFixed(2)}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
