import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowDownToLine, ArrowUpFromLine, ChevronRight, Layers, Receipt, Wallet as WalletIcon } from "lucide-react";
import { api } from "@/lib/api";
import type { DashboardData } from "@/lib/types";
import { Money, SimulatedTag } from "@/components/common/Primitives";
import { EmptyState, ErrorState, LoadingPanel } from "@/components/common/States";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/format";

const labels: Record<string, string> = {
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

export default function Wallet() {
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<DashboardData>("/api/dashboard"), refetchInterval: 20_000 });

  if (dashboard.isLoading) return <LoadingPanel label="Loading wallet" rows={4} />;
  if (dashboard.isError || !dashboard.data) return <ErrorState message="Wallet could not load." onRetry={() => dashboard.refetch()} />;

  const { portfolio, activity, positions } = dashboard.data;

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Test USD wallet</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">Wallet</h1>
        <p className="mt-1 text-sm text-muted-foreground">Deposit test credits, request a simulated withdrawal, and review every movement.</p>
      </div>

      <section className="panel overflow-hidden" aria-labelledby="wallet-balance">
        <div className="relative border-b border-border/70 p-5 sm:p-6">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/10 blur-3xl" aria-hidden />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <p id="wallet-balance" className="muted-label">Available to use</p>
                <SimulatedTag label="Test funds" />
              </div>
              <Money value={portfolio.availableUsd} className="mt-1.5 block font-display text-4xl font-semibold" />
              <p className="mt-1 text-xs text-muted-foreground">Total value {`$${portfolio.totalUsd.toLocaleString("en-US", { minimumFractionDigits: 2 })}`} including locked and reserved funds.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link to="/deposit"><ArrowDownToLine className="mr-2 h-4 w-4" aria-hidden /> Deposit</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/withdrawal"><ArrowUpFromLine className="mr-2 h-4 w-4" aria-hidden /> Withdraw</Link>
              </Button>
            </div>
          </div>
          <dl className="relative mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Available", value: portfolio.availableUsd },
              { label: "Reserved", value: portfolio.reservedUsd },
              { label: "Locked in plans", value: portfolio.lockedUsd },
              { label: "Pending deposits", value: portfolio.pendingDepositsUsd },
            ].map((item) => (
              <div key={item.label} className="kpi">
                <dt className="text-[11px] text-muted-foreground">{item.label}</dt>
                <dd className="figure mt-0.5 text-sm font-semibold">{item.label === "Pending deposits" && item.value === 0 ? "—" : `$${item.value.toLocaleString("en-US", { minimumFractionDigits: 2 })}`}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="grid grid-cols-2 divide-x divide-border/70 sm:grid-cols-4">
          {[
            { to: "/deposit", label: "Deposit crypto", hint: "BTC · USDT · SOL", icon: ArrowDownToLine },
            { to: "/withdrawal", label: "Withdraw", hint: "USDT on TRON", icon: ArrowUpFromLine },
            { to: "/positions", label: "Positions", hint: `${positions.length} active`, icon: Layers },
            { to: "/transactions", label: "Activity", hint: "Full ledger", icon: Receipt },
          ].map((action) => (
            <Link key={action.to} to={action.to} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/30">
              <action.icon className="h-4 w-4 text-primary" aria-hidden />
              <span className="min-w-0">
                <span className="block truncate text-xs font-medium">{action.label}</span>
                <span className="block truncate text-[10px] text-muted-foreground">{action.hint}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="panel" aria-labelledby="wallet-activity">
        <div className="panel-header">
          <h2 id="wallet-activity" className="text-sm font-semibold">Recent movements</h2>
          <Link to="/transactions" className="text-xs text-primary hover:underline">View all</Link>
        </div>
        {activity.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No movements yet" description="Fund your test account to see deposits, trades and plan entries here." icon={WalletIcon} compact />
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {activity.slice(0, 6).map((item) => (
              <li key={item.id}>
                <Link to="/transactions" className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/30">
                  <div className="min-w-0">
                    <p className="truncate text-sm">{labels[item.kind] ?? item.kind.replace(/_/g, " ")}</p>
                    <p className="text-[11px] text-muted-foreground">{timeAgo(item.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {item.amountUsd === 0 ? <span className="text-[11px] text-muted-foreground">No change</span> : <Money value={item.amountUsd} sign colorize className="text-sm" />}
                    <ChevronRight className="hidden h-3.5 w-3.5 text-muted-foreground sm:block" aria-hidden />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="border-t border-border/70 px-4 py-2.5 text-[11px] text-muted-foreground">
          Pending deposits are excluded from available funds until a reviewer credits them at the locked quote.
        </div>
      </section>
    </div>
  );
}
