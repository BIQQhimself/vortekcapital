import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowDownToLine, ArrowUpFromLine, ChevronRight, Clock, Layers, LineChart, Plus, Receipt } from "lucide-react";
import { api } from "@/lib/api";
import type { DashboardData } from "@/lib/types";
import { TickerStrip } from "@/components/market/TickerStrip";
import { ChangeBadge, Freshness, Money, SimulatedTag, StatusPill } from "@/components/common/Primitives";
import { EmptyState, ErrorState, LoadingPanel } from "@/components/common/States";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { countdown, dateOnly, price, timeAgo } from "@/lib/format";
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

export default function Dashboard() {
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch, dataUpdatedAt } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.get<DashboardData>("/api/dashboard"),
    refetchInterval: 20_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-11 animate-pulse rounded-lg bg-muted/40" />
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Portfolio</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">Welcome back, {user?.fullName.split(" ")[0]}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Simulated balances and outcomes. Quotes show their source and age.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link to="/deposit">
              <ArrowDownToLine className="mr-2 h-4 w-4" aria-hidden /> Deposit
            </Link>
          </Button>
          <Button asChild>
            <Link to="/withdrawal">
              <ArrowUpFromLine className="mr-2 h-4 w-4" aria-hidden /> Withdraw
            </Link>
          </Button>
        </div>
      </div>

      <TickerStrip quotes={watchlist} />

      <div className="grid items-start gap-4 lg:grid-cols-[1.45fr_1fr]">
        <section className="panel" aria-labelledby="portfolio-heading">
          <div className="panel-header">
            <div className="flex items-center gap-2">
              <h2 id="portfolio-heading" className="text-sm font-semibold">
                USD portfolio
              </h2>
              <SimulatedTag label="Test funds" />
            </div>
            <Freshness source={topQuote?.source} fetchedAt={topQuote?.fetchedAt} stale={topQuote?.stale} className="hidden sm:flex" />
          </div>
          <div className="panel-body">
            <p className="muted-label">Total value</p>
            <Money value={portfolio.totalUsd} className="mt-1 block text-4xl font-semibold" />
            <p className="mt-1 text-xs text-muted-foreground">
              Available plus funds locked in plans and pending withdrawals. Pending deposits are excluded until credited.
            </p>

            <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Available", value: portfolio.availableUsd, hint: "Ready to use" },
                { label: "Reserved", value: portfolio.reservedUsd, hint: "Withdrawals" },
                { label: "Locked", value: portfolio.lockedUsd, hint: "In plans" },
                { label: "Pending deposits", value: portfolio.pendingDepositsUsd, hint: `${portfolio.pendingDepositsCount} request${portfolio.pendingDepositsCount === 1 ? "" : "s"}` },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-border bg-surface px-3 py-2.5">
                  <dt className="text-[11px] text-muted-foreground">{item.label}</dt>
                  <dd className="figure mt-0.5 text-sm font-semibold">{item.label === "Pending deposits" && item.value === 0 ? "—" : `$${item.value.toLocaleString("en-US", { minimumFractionDigits: 2 })}`}</dd>
                  <p className="text-[10px] text-muted-foreground">{item.hint}</p>
                </div>
              ))}
            </dl>

            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link to="/transactions">
                  <Receipt className="mr-1.5 h-3.5 w-3.5" aria-hidden /> View activity
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/plans">
                  <Layers className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Compare plans
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/binary-trading">
                  <LineChart className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Open trading
                </Link>
              </Button>
            </div>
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
            <p className="mt-4 text-[10px] text-muted-foreground">Last refreshed {timeAgo(dataUpdatedAt)} · updates automatically</p>
          </div>
        </section>

        <section className="panel" aria-labelledby="watchlist-heading">
          <div className="panel-header">
            <h2 id="watchlist-heading" className="text-sm font-semibold">
              Watchlist
            </h2>
            <Link to="/binary-trading" className="text-xs text-primary hover:underline">
              Trade
            </Link>
          </div>
          <div className="divide-y divide-border/70">
            {watchlist.map((quote) => (
              <Link key={quote.symbol} to={`/binary-trading?symbol=${quote.symbol}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/30">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium">
                    {quote.symbol}
                    {quote.stale ? <span className="rounded border border-warning/40 px-1 text-[9px] uppercase text-warning">stale</span> : null}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">{quote.name}</p>
                </div>
                <div className="text-right">
                  <p className="figure text-sm">{quote.price ? `$${price(quote.price)}` : "—"}</p>
                  <ChangeBadge value={quote.changePct} />
                </div>
              </Link>
            ))}
          </div>
          <div className="border-t border-border px-4 py-2.5">
            <Freshness source={topQuote?.source} fetchedAt={topQuote?.fetchedAt} stale={topQuote?.stale} />
          </div>
        </section>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1.45fr_1fr]">
        <section className="panel" aria-labelledby="positions-heading">
          <div className="panel-header">
            <h2 id="positions-heading" className="text-sm font-semibold">
              Open positions
            </h2>
            <Link to="/positions" className="text-xs text-primary hover:underline">
              All positions
            </Link>
          </div>
          {positions.length === 0 && openTrades.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No open positions"
                description="Open a themed plan or place a binary trade to see it here."
                icon={Layers}
                action={
                  <Button asChild size="sm" variant="outline">
                    <Link to="/plans">
                      <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Compare plans
                    </Link>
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
                    <p className="text-[11px] text-muted-foreground">
                      {position.theme} · matures {dateOnly(position.maturesAt)}
                    </p>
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

        <section className="panel" aria-labelledby="activity-heading">
          <div className="panel-header">
            <h2 id="activity-heading" className="text-sm font-semibold">
              Recent activity
            </h2>
            <Link to="/transactions" className="text-xs text-primary hover:underline">
              View all
            </Link>
          </div>
          {activity.length === 0 ? (
            <div className="p-4">
              <EmptyState title="No activity yet" description="Deposits, trades and plan results appear here." icon={Receipt} compact />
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
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
          Market data: CoinGecko free API, cached server-side. {topQuote?.fetchedAt ? `Latest batch ${timeAgo(topQuote.fetchedAt)}.` : "Waiting for first batch."}
        </span>
        <Link to="/settings" className="text-primary hover:underline">
          Manage account
          <ChevronRight className="ml-0.5 inline h-3 w-3" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
