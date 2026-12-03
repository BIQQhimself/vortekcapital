import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Info, LayoutGrid, Loader2, Rows3, Search } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import type { Plan } from "@/lib/types";
import { PlanCard } from "@/components/plans/PlanCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Money } from "@/components/common/Primitives";
import { EmptyState, ErrorState, InlineError, InlineNote, LoadingPanel } from "@/components/common/States";
import { useAuth } from "@/context/AuthContext";
import { dateOnly, usd } from "@/lib/format";
import { cn } from "@/lib/utils";

const RISKS = ["All risks", "Low", "Moderate", "High", "Very high"];

export default function Plans() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [theme, setTheme] = useState("All themes");
  const [risk, setRisk] = useState("All risks");
  const [sort, setSort] = useState<"minimum" | "risk">("minimum");
  const [view, setView] = useState<"cards" | "compare">("cards");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Plan | null>(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);

  const plans = useQuery({ queryKey: ["plans"], queryFn: () => api.get<{ plans: Plan[] }>("/api/plans") });

  const themes = useMemo(() => ["All themes", ...Array.from(new Set((plans.data?.plans ?? []).map((plan) => plan.theme)))], [plans.data]);

  const filtered = useMemo(() => {
    const list = (plans.data?.plans ?? []).filter((plan) => {
      const matchesTheme = theme === "All themes" || plan.theme === theme;
      const matchesRisk = risk === "All risks" || plan.risk === risk;
      const text = `${plan.name} ${plan.summary} ${plan.theme}`.toLowerCase();
      return matchesTheme && matchesRisk && text.includes(query.trim().toLowerCase());
    });
    const riskRank: Record<string, number> = { Low: 1, Moderate: 2, High: 3, "Very high": 4 };
    return list.sort((a, b) => (sort === "minimum" ? a.minUsd - b.minUsd : riskRank[a.risk] - riskRank[b.risk]));
  }, [plans.data, theme, risk, query, sort]);

  const open = useMutation({
    mutationFn: (plan: Plan) => api.post<{ position: { id: string } }>(`/api/plans/${plan.id}/open`, { amountUsd: Number(amount) }),
    onSuccess: () => {
      toast.success("Plan opened", { description: "Simulated results will post every 24 hours." });
      setSelected(null);
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["positions"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (caught) => setError(errorMessage(caught)),
  });

  const start = (plan: Plan) => {
    setSelected(plan);
    setAmount(String(plan.minUsd));
    setError(null);
  };

  const amountNumber = Number(amount) || 0;
  const available = user?.availableUsd ?? 0;
  const invalid = selected ? amountNumber < selected.minUsd || amountNumber > available : false;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Allocate test capital</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-semibold tracking-tight">Investment plans</h1>
            <span className="rounded-full border border-border px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">17 concepts</span>
          </div>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            17 themed concepts across AI, stocks, crypto, technology, commodities, individual companies and forex. Minimums follow a fixed ladder that
            rises 11.9% per plan; that is a deposit minimum, not a return.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-border p-1">
          <button
            className={cn("flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs", view === "cards" ? "bg-muted text-foreground" : "text-muted-foreground")}
            onClick={() => setView("cards")}
            aria-pressed={view === "cards"}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden /> Cards
          </button>
          <button
            className={cn("flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs", view === "compare" ? "bg-muted text-foreground" : "text-muted-foreground")}
            onClick={() => setView("compare")}
            aria-pressed={view === "compare"}
          >
            <Rows3 className="h-3.5 w-3.5" aria-hidden /> Compare
          </button>
        </div>
      </div>

      <div className="scrollbar-thin -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter by theme">
        {themes.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setTheme(name)}
            aria-pressed={theme === name}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              theme === name ? "border-primary/50 bg-primary/15 text-primary" : "border-border text-muted-foreground hover:border-primary/30 hover:text-foreground",
            )}
          >
            {name}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="relative min-w-[190px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search plans" className="h-10 pl-9" aria-label="Search plans" />
        </div>
        <select value={risk} onChange={(event) => setRisk(event.target.value)} className="h-10 rounded-lg border border-input bg-background/60 px-3 text-sm" aria-label="Filter by risk">
          {RISKS.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select value={sort} onChange={(event) => setSort(event.target.value as "minimum" | "risk")} className="h-10 rounded-lg border border-input bg-background/60 px-3 text-sm" aria-label="Sort plans">
          <option value="minimum">Sort: minimum</option>
          <option value="risk">Sort: risk</option>
        </select>
      </div>

      <div className="rounded-xl border border-border bg-surface px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <p className="flex items-start gap-2">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
          Every plan is locked for 30 days in this test build. A simulated performance entry posts every 24 hours and can be a gain or a loss. Only
          credited gains are withdrawable before maturity; at maturity the remaining test principal is released. There is no fixed daily yield and no
          guaranteed payout.
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Showing {filtered.length} of {plans.data?.plans.length ?? 17} plans
          {theme !== "All themes" ? ` · ${theme}` : ""}
          {risk !== "All risks" ? ` · ${risk} risk` : ""}
        </span>
        {(theme !== "All themes" || risk !== "All risks" || query) && (
          <button
            type="button"
            onClick={() => { setTheme("All themes"); setRisk("All risks"); setQuery(""); }}
            className="text-primary hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {plans.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <LoadingPanel key={index} label="Loading plans" rows={2} />
          ))}
        </div>
      ) : plans.isError ? (
        <ErrorState message="Plans could not load." onRetry={() => plans.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No plans match those filters" description="Clear the search or choose another theme." />
      ) : view === "cards" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((plan) => (
            <PlanCard key={plan.id} plan={plan} onOpen={start} />
          ))}
        </div>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="data-table min-w-[860px]">
            <thead>
              <tr>
                <th>#</th>
                <th>Plan</th>
                <th>Theme</th>
                <th>Minimum</th>
                <th>Term</th>
                <th>Risk</th>
                <th>Exit rule</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((plan) => (
                <tr key={plan.id} className="hover:bg-muted/30">
                  <td className="figure text-xs text-muted-foreground">{plan.id}</td>
                  <td className="font-medium">{plan.name}</td>
                  <td className="text-xs text-muted-foreground">{plan.theme}</td>
                  <td className="figure">{usd(plan.minUsd)}</td>
                  <td className="figure">{plan.termDays} days</td>
                  <td className="text-xs">{plan.risk}</td>
                  <td className="max-w-[280px] text-xs text-muted-foreground">{plan.exitRule}</td>
                  <td>
                    <Button size="sm" variant="outline" onClick={() => start(plan)}>
                      Open
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(openState) => !openState && setSelected(null)}>
        <DialogContent className="max-w-md">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle className="text-base">{selected.name}</DialogTitle>
                <DialogDescription>
                  {selected.theme} · {selected.risk} risk · {selected.termDays}-day lock
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-surface px-3 py-3 text-sm">
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Minimum</dt>
                    <dd className="figure font-medium">{usd(selected.minUsd)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Matures</dt>
                    <dd className="figure font-medium">{dateOnly(Date.now() + selected.termDays * 86_400_000)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Available</dt>
                    <dd className="mt-0.5">
                      <Money value={available} className="font-medium" />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Simulated daily range</dt>
                    <dd className="figure font-medium">±{(selected.volatilityBps / 100).toFixed(1)}% of principal</dd>
                  </div>
                </dl>

                <Field label="Test principal to lock (USD)" htmlFor="plan-amount" hint={`Minimum ${usd(selected.minUsd)}. Locked for ${selected.termDays} days.`}>
                  <Input
                    id="plan-amount"
                    inputMode="decimal"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value.replace(/[^\d.]/g, ""))}
                  />
                </Field>

                <InlineError message={error ?? (invalid ? (amountNumber < selected.minUsd ? `Minimum is ${usd(selected.minUsd)}.` : "That is more than your available balance.") : null)} />
                <InlineNote>
                  Results are simulated and may be negative. Gains post every 24 hours; losses reduce credited gains only, never the locked principal.
                  No fixed yield, no guaranteed payout.
                </InlineNote>
                <div className="flex gap-2">
                  <Button variant="ghost" className="flex-1" onClick={() => setSelected(null)}>
                    Cancel
                  </Button>
                  <Button className="flex-[2]" disabled={open.isPending || invalid || amountNumber <= 0} onClick={() => open.mutate(selected)} data-testid="confirm-open-plan">
                    {open.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                    Lock {amount ? usd(amountNumber) : "principal"} for {selected.termDays} days
                  </Button>
                </div>
                <p className="text-center text-[11px] text-muted-foreground">
                  <Link to="/positions" className="text-primary hover:underline">
                    See my positions
                  </Link>
                </p>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
