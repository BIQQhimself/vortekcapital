import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowDownToLine, ArrowUpFromLine, ChevronRight, Clock, Layers, LineChart, Plus, Receipt, Settings2, Wallet } from "lucide-react";
import { api } from "@/lib/api";
import type { DashboardData } from "@/lib/types";
import { TickerStrip } from "@/components/market/TickerStrip";
import { ChangeBadge, Freshness, Money, SimulatedTag, StatusPill } from "@/components/common/Primitives";
import { EmptyState, ErrorState, LoadingPanel } from "@/components/common/States";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { countdown, dateOnly, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const kindLabels: Record<string, string> = {
  deposit_credit: "Deposit credited",
  withdrawal_reserve: "Withdrawal requested",
  withdrawal_release: "Withdrawal declined",
  withdrawal_payout: "Withdrawal paid",
  trade_stake: "Trade stake",
  trade_payout: "Trade payout",
  trade_void_refund: "Trade voided",
  plan_principal_lock: "Plan opened",
  plan_principal_release: "Plan matured",
  plan_gain: "Plan daily gain",
  plan_loss: "Plan daily loss",
  voucher_credit: "Voucher redeemed",
  admin_adjustment: "Balance adjustment",
  seed_balance: "Starting test balance",
};

type Mode = "standard" | "professional";
const MODE_KEY = "vortek-dashboard-mode";
const WIDGET_KEY = "vortek-dashboard-widgets";
type Widget = "watchlist" | "exposure" | "positions" | "activity";
const allWidgets: { id: Widget; label: string }[] = [
  { id: "watchlist", label: "Watchlist" },
  { id: "exposure", label: "Exposure & allocation" },
  { id: "positions", label: "Open positions" },
  { id: "activity", label: "Recent activity" },
];

function readMode(): Mode {
  return localStorage.getItem(MODE_KEY) === "professional" ? "professional" : "standard";
}

function readWidgets(): Widget[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(WIDGET_KEY) || "[]");
    if (Array.isArray(parsed) && parsed.length) return parsed.filter((id): id is Widget => allWidgets.some((widget) => widget.id === id));
  } catch {
    // defaults below
  }
  return allWidgets.map((widget) => widget.id);
}

function AllocationDonut({ available, reserved, locked }: { available: number; reserved: number; locked: number }) {
  const total = available + reserved + locked;
  const segments = [
    { label: "Available", value: available, color: "hsl(var(--primary))" },
    { label: "Reserved", value: reserved, color: "hsl(var(--platinum))" },
    { label: "Locked in plans", value: locked, color: "hsl(var(--success))" },
  ];
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 100 100" className="h-28 w-28 shrink-0" role="img" aria-label={`Allocation: ${segments.map((segment) => `${segment.label} ${total ? Math.round((segment.value / total) * 100) : 0}%`).join(", ")}`}>
        <circle cx="50" cy="50" r={radius} fill="none" stroke="hsl(var(--muted))" strokeWidth="10" />
        {total > 0
          ? segments.map((segment) => {
              const length = (segment.value / total) * circumference;
              const dash = `${length} ${circumference - length}`;
              const element = (
                <circle
                  key={segment.label}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth="10"
                  strokeDasharray={dash}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 50 50)"
                />
              );
              offset += length;
              return element;
            })
          : null}
        <text x="50" y="48" textAnchor="middle" fontSize="9" fill="hsl(var(--muted-foreground))">Allocated</text>
        <text x="50" y="60" textAnchor="middle" fontSize="11" fontWeight="600" fill="hsl(var(--foreground))">
          {total ? `${Math.round(((reserved + locked) / total) * 100)}%` : "—"}
        </text>
      </svg>
      <ul className="min-w-0 flex-1 space-y-2 text-xs">
        {segments.map((segment) => (
          <li key={segment.label} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: segment.color }} aria-hidden />
              <span className="truncate">{segment.label}</span>
            </span>
            <Money value={segment.value} className="font-medium" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [mode, setMode] = useState<Mode>(() => readMode());
  const [widgets, setWidgets] = useState<Widget[]>(() => readWidgets());
  const [customizing, setCustomizing] = useState(false);
  const { data, isLoading, isError, error, refetch, dataUpdatedAt } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.get<DashboardData>("/api/dashboard"),
    refetchInterval: 20_000,
  });

  const analytics = useMemo(() => {
    if (!data) return null;
    const tradeExposure = data.openTrades.reduce((sum, trade) => sum + trade.stakeUsd, 0);
    const planExposure = data.positions.reduce((sum, position) => sum + position.principalUsd, 0);
    const netMovement = data.activity.reduce((sum, item) => sum + item.amountUsd, 0);
    const utilization = data.portfolio.totalUsd ? (data.portfolio.reservedUsd + data.portfolio.lockedUsd) / data.portfolio.totalUsd : 0;
    return { tradeExposure, planExposure, netMovement, utilization };
  }, [data]);

  const updateMode = (next: Mode) => {
    setMode(next);
    localStorage.setItem(MODE_KEY, next);
  };

  const toggleWidget = (id: Widget) => {
    const next = widgets.includes(id) ? widgets.filter((widget) => widget !== id) : [...widgets, id];
    setWidgets(next);
    localStorage.setItem(WIDGET_KEY, JSON.stringify(next));
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-xl bg-muted/40" />
        <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
          <LoadingPanel label="Loading portfolio" />
          <LoadingPanel label="Loading watchlist" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState message={error instanceof Error ? error.message : "Dashboard could not load."} onRetry={() => refetch()} />;
  }

  const { portfolio, watchlist, positions, openTrades, activity } = data;
  const topQuote = watchlist[0];
  const show = (id: Widget) => widgets.includes(id);
  const professional = mode === "professional";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Portfolio</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">Welcome back, {user?.fullName.split(" ")[0]}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {professional ? "Professional view — denser figures, exposure and allocation." : "Simulated balances and outcomes. Quotes show their source and age."}
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          <div role="group" aria-label="Dashboard mode" className="inline-flex w-full rounded-lg border border-border bg-surface p-0.5 sm:w-auto">
            {(["standard", "professional"] as Mode[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => updateMode(item)}
                aria-pressed={mode === item}
                className={cn(
                  "tap-target rounded-md px-3 text-xs font-medium capitalize transition-colors",
                  mode === item ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {professional ? (
              <Button variant="outline" size="sm" className="flex-1 sm:flex-none" onClick={() => setCustomizing((value) => !value)} aria-expanded={customizing}>
                <Settings2 className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Widgets
              </Button>
            ) : null}
            <Button asChild variant="outline" size="sm" className="flex-1 sm:flex-none">
              <Link to="/deposit"><ArrowDownToLine className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Deposit</Link>
            </Button>
            <Button asChild size="sm" className="flex-1 sm:flex-none">
              <Link to="/withdrawal"><ArrowUpFromLine className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Withdraw</Link>
            </Button>
          </div>
        </div>
      </div>

      {professional && customizing ? (
        <div className="rounded-xl border border-border bg-card p-3">
          <p className="text-xs font-medium">Visible widgets</p>
          <div className="mt-2 flex flex-wrap gap-3">
            {allWidgets.map((widget) => (
              <label key={widget.id} className="inline-flex min-h-[32px] items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={show(widget.id)} onChange={() => toggleWidget(widget.id)} className="h-4 w-4 rounded border-input accent-[hsl(var(--primary))]" />
                {widget.label}
              </label>
            ))}
          </div>
        </div>
      ) : null}

      <TickerStrip quotes={watchlist} />

      <div className="grid items-start gap-4 lg:grid-cols-[1.45fr_1fr]">
        <section className="panel" aria-labelledby="portfolio-heading">
          <div className="panel-header">
            <div className="flex items-center gap-2">
              <h2 id="portfolio-heading" className="text-sm font-semibold">USD portfolio</h2>
              <SimulatedTag label="Test funds" />
            </div>
            <Freshness source={topQuote?.source} fetchedAt={topQuote?.fetchedAt} stale={topQuote?.stale} className="hidden sm:flex" />
          </div>
          <div className="panel-body">
            <p className="muted-label">Total value</p>
            <Money value={portfolio.totalUsd} className="mt-1 block font-display text-4xl font-semibold" />
            <p className="mt-1 text-xs text-muted-foreground">
              Available plus funds locked in plans and reserved for withdrawals. Pending deposits are excluded until credited.
            </p>

            <div className="mt-5 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div className="flex h-full">
                <div style={{ width: `${portfolio.totalUsd ? (portfolio.availableUsd / portfolio.totalUsd) * 100 : 0}%` }} className="bg-primary" />
                <div style={{ width: `${portfolio.totalUsd ? (portfolio.reservedUsd / portfolio.totalUsd) * 100 : 0}%` }} className="bg-[hsl(var(--platinum))]" />
                <div style={{ width: `${portfolio.totalUsd ? (portfolio.lockedUsd / portfolio.totalUsd) * 100 : 0}%` }} className="bg-success" />
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Available", value: portfolio.availableUsd, hint: "Ready to use" },
                { label: "Reserved", value: portfolio.reservedUsd, hint: "Withdrawals" },
                { label: "Locked", value: portfolio.lockedUsd, hint: "In plans" },
                { label: "Pending deposits", value: portfolio.pendingDepositsUsd, hint: `${portfolio.pendingDepositsCount} request${portfolio.pendingDepositsCount === 1 ? "" : "s"}` },
              ].map((item) => (
                <div key={item.label} className="kpi">
                  <dt className="text-[11px] text-muted-foreground">{item.label}</dt>
                  <dd className="figure mt-0.5 text-sm font-semibold">{item.label === "Pending deposits" && item.value === 0 ? "—" : `$${item.value.toLocaleString("en-US", { minimumFractionDigits: 2 })}`}</dd>
                  <p className="text-[10px] text-muted-foreground">{item.hint}</p>
                </div>
              ))}
            </dl>

            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link to="/transactions"><Receipt className="mr-1.5 h-3.5 w-3.5" aria-hidden /> View activity</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/plans"><Layers className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Compare plans</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/binary-trading"><LineChart className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Open trading</Link>
              </Button>
            </div>

            {professional ? (
              <div className="mt-5 grid gap-3 border-t border-border/70 pt-4 sm:grid-cols-3">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Utilisation</p>
                  <p className="figure mt-1 text-sm font-semibold">{(analytics!.utilization * 100).toFixed(1)}%</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Open trade stakes</p>
                  <Money value={analytics!.tradeExposure} className="mt-1 block text-sm font-semibold" />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Plan principal</p>
                  <Money value={analytics!.planExposure} className="mt-1 block text-sm font-semibold" />
                </div>
              </div>
            ) : (
              <div className="mt-5 border-t border-border/70 pt-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Start here</p>
                <ol className="mt-2 grid gap-2 sm:grid-cols-3">
                  {[
                    { to: "/deposit", title: "1. Fund with test credits", body: "Testnet address and QR" },
                    { to: "/plans", title: "2. Compare 17 plans", body: "Minimum, term and risk" },
                    { to: "/binary-trading", title: "3. Try a 5s replay trade", body: "Simulated expiry" },
                  ].map((step) => (
                    <li key={step.to}>
                      <Link to={step.to} className="block rounded-lg border border-border bg-surface px-3 py-2 transition-colors hover:border-primary/40 hover:bg-muted/40">
                        <span className="block text-xs font-medium">{step.title}</span>
                        <span className="mt-0.5 block text-[10px] text-muted-foreground">{step.body}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <p className="mt-4 text-[10px] text-muted-foreground">Last refreshed {timeAgo(dataUpdatedAt)} · updates automatically</p>
          </div>
        </section>

        {show("watchlist") ? (
          <section className="panel" aria-labelledby="watchlist-heading">
            <div className="panel-header">
              <h2 id="watchlist-heading" className="text-sm font-semibold">Watchlist</h2>
              <Link to="/binary-trading" className="text-xs text-primary hover:underline">Trade</Link>
            </div>
            <ul className="divide-y divide-border/70">
              {watchlist.map((quote) => (
                <li key={quote.symbol}>
                  <Link to={`/binary-trading?symbol=${encodeURIComponent(quote.symbol)}`} className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-muted/30">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-medium">
                        {quote.symbol}
                        {quote.simulated ? <span className="text-[9px] uppercase text-warning">sim</span> : null}
                      </p>
                      <p className="text-[11px] text-muted-foreground">{quote.name ?? quote.symbol}</p>
                    </div>
                    <div className="text-right">
                      <p className="figure text-sm">{quote.price !== null ? `$${quote.price.toLocaleString("en-US", { maximumFractionDigits: quote.price >= 100 ? 2 : 4 })}` : "—"}</p>
                      <ChangeBadge value={quote.changePct} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="border-t border-border/70 px-4 py-2.5">
              <Freshness source={topQuote?.source} fetchedAt={topQuote?.fetchedAt} stale={topQuote?.stale} />
            </div>
          </section>
        ) : null}
      </div>

      {professional && show("exposure") ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="panel" aria-labelledby="allocation-heading">
            <div className="panel-header">
              <h2 id="allocation-heading" className="text-sm font-semibold">Allocation</h2>
              <span className="text-[11px] text-muted-foreground">Test USD</span>
            </div>
            <div className="panel-body">
              <AllocationDonut available={portfolio.availableUsd} reserved={portfolio.reservedUsd} locked={portfolio.lockedUsd} />
            </div>
          </section>
          <section className="panel" aria-labelledby="exposure-heading">
            <div className="panel-header">
              <h2 id="exposure-heading" className="text-sm font-semibold">Exposure</h2>
              <span className="text-[11px] text-muted-foreground">Open risk</span>
            </div>
            <div className="panel-body space-y-3">
              {[
                { label: "Open binary stakes", value: analytics!.tradeExposure, hint: `${openTrades.length} open` },
                { label: "Plan principal", value: analytics!.planExposure, hint: `${positions.length} active` },
                { label: "Reserved for withdrawals", value: portfolio.reservedUsd, hint: "Held" },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 border-b border-border/60 pb-2 last:border-0 last:pb-0">
                  <div>
                    <p className="text-xs">{row.label}</p>
                    <p className="text-[10px] text-muted-foreground">{row.hint}</p>
                  </div>
                  <Money value={row.value} className="text-sm font-medium" />
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2">
                <div>
                  <p className="text-xs font-medium">Net recent ledger movement</p>
                  <p className="text-[10px] text-muted-foreground">Last {activity.length} entries, excluding pending</p>
                </div>
                <Money value={analytics!.netMovement} sign colorize className="text-sm font-semibold" />
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {show("positions") ? (
        <section className="panel" aria-labelledby="positions-heading">
          <div className="panel-header">
            <h2 id="positions-heading" className="text-sm font-semibold">Open positions</h2>
            <Link to="/positions" className="text-xs text-primary hover:underline">All positions</Link>
          </div>
          {positions.length === 0 && openTrades.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No open positions"
                description="Open a themed plan or place a binary trade to see it here."
                icon={Layers}
                action={
                  <Button asChild size="sm" variant="outline">
                    <Link to="/plans"><Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Compare plans</Link>
                  </Button>
                }
                compact
              />
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {positions.map((position) => (
                <Link key={position.id} to="/positions" className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/30">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{position.planName}</p>
                    <p className="text-[11px] text-muted-foreground">{position.theme} · matures {dateOnly(position.maturesAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="figure text-sm">${position.principalUsd.toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
                      <p className={cn("figure text-[11px]", position.creditedGainsUsd >= 0 ? "text-up" : "text-down")}>
                        {position.creditedGainsUsd >= 0 ? "+" : "−"}${Math.abs(position.creditedGainsUsd).toFixed(2)} gains
                      </p>
                    </div>
                    <StatusPill status={position.status} />
                  </div>
                </Link>
              ))}
              {openTrades.map((trade) => (
                <Link key={trade.id} to="/binary-trading" className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/30">
                  <div>
                    <p className="text-sm font-medium">
                      {trade.symbol} <span className={trade.direction === "up" ? "text-up" : "text-down"}>{trade.direction.toUpperCase()}</span>
                    </p>
                    <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="h-3 w-3" aria-hidden /> expires in {countdown(trade.expiresAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="figure text-sm">${trade.stakeUsd.toFixed(2)}</span>
                    <StatusPill status={trade.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {show("activity") ? (
        <section className="panel" aria-labelledby="activity-heading">
          <div className="panel-header">
            <h2 id="activity-heading" className="text-sm font-semibold">Recent activity</h2>
            <Link to="/transactions" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          {activity.length === 0 ? (
            <div className="p-4">
              <EmptyState title="No activity yet" description="Deposits, trades and plan results appear here." icon={Receipt} compact />
            </div>
          ) : professional ? (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Event</th>
                    <th scope="col">When</th>
                    <th scope="col" className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {activity.slice(0, 10).map((item) => (
                    <tr key={item.id}>
                      <td className="text-xs">{kindLabels[item.kind] ?? item.kind}</td>
                      <td className="text-[11px] text-muted-foreground">{timeAgo(item.createdAt)}</td>
                      <td className="text-right">
                        {item.amountUsd === 0 ? <span className="text-[11px] text-muted-foreground">No change</span> : <Money value={item.amountUsd} sign colorize className="text-xs" />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ul className="divide-y divide-border/70">
              {activity.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm">{kindLabels[item.kind] ?? item.kind}</p>
                    <p className="text-[11px] text-muted-foreground">{timeAgo(item.createdAt)}</p>
                  </div>
                  {item.amountUsd === 0 ? (
                    <span className="text-[11px] text-muted-foreground">No balance change</span>
                  ) : (
                    <Money value={item.amountUsd} sign colorize className="text-sm" />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
          Market data: CoinGecko free API, cached server-side. {topQuote?.fetchedAt ? `Latest batch ${timeAgo(topQuote.fetchedAt)}.` : "Waiting for first batch."}
        </span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" aria-hidden /> Test USD</span>
          <Link to="/settings" className="text-primary hover:underline">
            Manage account <ChevronRight className="ml-0.5 inline h-3 w-3" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
