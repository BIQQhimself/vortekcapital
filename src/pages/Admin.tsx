import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useParams } from "react-router-dom";
import { Activity, ArrowRight, Banknote, CalendarClock, CheckCircle2, CircleHelp, Clock, Gauge, Layers, Mail, ShieldAlert, Ticket, TrendingUp, Users, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { api, errorMessage } from "@/lib/api";
import type { AdminOverview } from "@/lib/types";
import { AdminSecurityBanner, AdminSecurityContext, handleAdminError, useAdminSecurity } from "@/components/admin/shared";
import { DepositsSection, WithdrawalsSection } from "@/components/admin/Queues";
import { UsersSection } from "@/components/admin/Users";
import { AuditSection, MarketSection, OutboxSection, SupportInboxSection, VouchersSection } from "@/components/admin/Tools";
import { ErrorState, LoadingPanel } from "@/components/common/States";
import { Freshness, Money, SimulatedTag } from "@/components/common/Primitives";
import { Button } from "@/components/ui/button";
import { dateTime, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { key: "overview", label: "Overview", icon: Gauge },
  { key: "deposits", label: "Deposits", icon: Banknote },
  { key: "withdrawals", label: "Withdrawals", icon: TrendingUp },
  { key: "users", label: "User management", icon: Users },
  { key: "vouchers", label: "Vouchers", icon: Ticket },
  { key: "support", label: "Support inbox", icon: CircleHelp },
  { key: "market", label: "Market data", icon: Layers },
  { key: "outbox", label: "Email outbox", icon: Mail },
  { key: "audit", label: "Audit log", icon: Activity },
];

export default function Admin() {
  const { user } = useAuth();
  const params = useParams();
  const queryClient = useQueryClient();
  const section = params.section ?? "overview";
  const [securityExpiresAt, setSecurityExpiresAt] = useState<number | null>(null);

  const overview = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => api.get<AdminOverview>("/api/admin/overview"),
    refetchInterval: 20_000,
  });

  const clock = useMutation({
    mutationFn: (input: { advanceDays?: number; reset?: boolean }) => api.post<{ clock: { offsetMs: number } }>("/api/admin/clock", input),
    onSuccess: (result) => {
      toast.success(result.clock.offsetMs ? `Demo clock advanced by ${(result.clock.offsetMs / 86_400_000).toFixed(0)} days` : "Demo clock reset");
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      queryClient.invalidateQueries({ queryKey: ["admin-positions"] });
    },
    onError: (caught) => toast.error(handleAdminError(caught, () => setSecurityExpiresAt(null))),
  });

  const context = useMemo(
    () => ({ expiresAt: securityExpiresAt ?? overview.data?.securityCheckExpiresAt ?? null, markRequired: () => setSecurityExpiresAt(null) }),
    [securityExpiresAt, overview.data],
  );

  if (user && user.role !== "admin") return <Navigate to="/dashboard" replace />;

  const counts = overview.data?.queues;
  const badges: Record<string, number> = {
    deposits: (counts?.pendingDeposits ?? 0) + (counts?.depositExceptions ?? 0),
    withdrawals: counts?.pendingWithdrawals ?? 0,
    support: counts?.unreadSupport ?? 0,
  };

  return (
    <AdminSecurityContext.Provider value={context}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">One Super Admin</p>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">Admin command centre</h1>
            <p className="mt-1 text-sm text-muted-foreground">Queues, user records, demo settings and the demo outbox in one place.</p>
          </div>
          <SimulatedTag label="Demo only" />
        </div>

        <AdminSecurityBanner onVerified={(expiresAt) => setSecurityExpiresAt(expiresAt)} />

        <div className="scrollbar-thin flex gap-1 overflow-x-auto border-b border-border pb-px md:flex-wrap md:overflow-visible" role="tablist" aria-label="Admin sections">
          {SECTIONS.map((entry) => (
            <Link
              key={entry.key}
              to={entry.key === "overview" ? "/admin" : `/admin/${entry.key}`}
              role="tab"
              aria-selected={section === entry.key}
              className={cn(
                "flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm",
                section === entry.key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <entry.icon className="h-4 w-4" aria-hidden />
              {entry.label}
              {badges[entry.key] ? <span className="rounded-full bg-warning/20 px-1.5 text-[10px] font-semibold text-warning">{badges[entry.key]}</span> : null}
            </Link>
          ))}
        </div>

        {overview.isLoading ? (
          <LoadingPanel label="Loading admin overview" rows={5} />
        ) : overview.isError || !overview.data ? (
          <ErrorState message="Admin overview could not load." onRetry={() => overview.refetch()} />
        ) : section === "overview" ? (
          <Overview data={overview.data} clockBusy={clock.isPending} onClock={(input) => clock.mutate(input)} />
        ) : section === "deposits" ? (
          <DepositsSection />
        ) : section === "withdrawals" ? (
          <WithdrawalsSection />
        ) : section === "users" ? (
          <UsersSection />
        ) : section === "vouchers" ? (
          <VouchersSection />
        ) : section === "support" ? (
          <SupportInboxSection />
        ) : section === "market" ? (
          <MarketSection />
        ) : section === "outbox" ? (
          <OutboxSection />
        ) : section === "audit" ? (
          <AuditSection />
        ) : (
          <ErrorState message="Unknown admin section." />
        )}
      </div>
    </AdminSecurityContext.Provider>
  );
}

function Overview({ data, onClock, clockBusy }: { data: AdminOverview; onClock: (input: { advanceDays?: number; reset?: boolean }) => void; clockBusy: boolean }) {
  const security = useAdminSecurity();
  const queues = [
    { label: "Pending deposits", value: data.queues.pendingDeposits, detail: <Money value={data.queues.pendingDepositsUsd} />, to: "/admin/deposits", icon: Banknote, tone: "warning" },
    { label: "Pending withdrawals", value: data.queues.pendingWithdrawals, detail: <Money value={data.queues.pendingWithdrawalsUsd} />, to: "/admin/withdrawals", icon: TrendingUp, tone: "warning" },
    { label: "Unread support", value: data.queues.unreadSupport, detail: "Conversations", to: "/admin/support", icon: CircleHelp, tone: "info" },
    { label: "Deposit exceptions", value: data.queues.depositExceptions, detail: "Unmatched payments", to: "/admin/deposits", icon: ShieldAlert, tone: "danger" },
  ] as const;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {queues.map((queue) => (
          <Link key={queue.label} to={queue.to} className="panel group px-4 py-3 transition-colors hover:border-primary/40">
            <div className="flex items-center justify-between">
              <p className="muted-label">{queue.label}</p>
              <queue.icon className={cn("h-4 w-4", queue.tone === "danger" ? "text-destructive" : queue.tone === "info" ? "text-primary" : "text-warning")} aria-hidden />
            </div>
            <p className="figure mt-1.5 text-2xl font-semibold">{queue.value}</p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
              {queue.detail}
              <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
            </p>
          </Link>
        ))}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <section className="panel lg:col-span-2">
          <div className="panel-header">
            <h2 className="text-sm font-semibold">Platform totals</h2>
            <span className="text-[11px] text-muted-foreground">Demo balances</span>
          </div>
          <div className="grid grid-cols-3 divide-x divide-border">
            {[
              { label: "Members", value: String(data.totals.users) },
              { label: "Available", value: `$${data.totals.availableUsd.toLocaleString("en-US", { minimumFractionDigits: 2 })}` },
              { label: "Reserved", value: `$${data.totals.reservedUsd.toLocaleString("en-US", { minimumFractionDigits: 2 })}` },
            ].map((item) => (
              <div key={item.label} className="px-4 py-4">
                <p className="text-[11px] text-muted-foreground">{item.label}</p>
                <p className="figure mt-1 text-lg font-semibold">{item.value}</p>
              </div>
            ))}
          </div>
          <div className="border-t border-border px-4 py-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium">
              <CalendarClock className="h-3.5 w-3.5 text-primary" aria-hidden /> Demo clock
              {data.clock.simulated ? <span className="rounded border border-warning/40 px-1 text-[9px] uppercase text-warning">advanced</span> : null}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Server time {dateTime(data.clock.now)} · offset {(data.clock.offsetMs / 86_400_000).toFixed(1)} days. Advancing the clock runs daily plan postings and
              maturities immediately.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={clockBusy} onClick={() => onClock({ advanceDays: 1 })}>
                +1 day
              </Button>
              <Button size="sm" variant="outline" disabled={clockBusy} onClick={() => onClock({ advanceDays: 30 })}>
                +30 days
              </Button>
              <Button size="sm" variant="ghost" disabled={clockBusy} onClick={() => onClock({ reset: true })}>
                Reset clock
              </Button>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="text-sm font-semibold">Market feeds</h2>
            <Link to="/admin/market" className="text-xs text-primary hover:underline">
              Configure
            </Link>
          </div>
          <ul className="divide-y divide-border/70">
            {data.market.map((provider) => (
              <li key={provider.key} className="px-4 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium">{provider.name}</p>
                  <span className={cn("text-[10px] uppercase", provider.enabled ? "text-success" : "text-muted-foreground")}>{provider.enabled ? provider.status : "disabled"}</span>
                </div>
                <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{provider.reason ?? "Healthy"}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <h2 className="text-sm font-semibold">Real-money readiness</h2>
          <span className={cn("text-[10px] font-semibold uppercase tracking-wide", data.readiness.ready ? "text-success" : "text-warning")}>
            {data.readiness.ready ? "Ready" : "Blocked"}
          </span>
        </div>
        <p className="border-b border-border px-4 py-3 text-xs text-muted-foreground">
          {data.readiness.requested
            ? data.readiness.blockedReason
            : "Real-money mode is off. This build uses demo balances, testnet deposits and simulated payouts only."}
        </p>
        <ul className="grid gap-2 px-4 py-3 sm:grid-cols-2">
          {data.readiness.checks.map((check) => (
            <li key={check.key} className="flex items-start gap-2 text-xs">
              {check.ok ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden />
              ) : (
                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
              )}
              <span>
                <span className="font-medium">{check.label}</span>
                <span className="block text-[10px] text-muted-foreground">{check.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2 className="text-sm font-semibold">Recent admin activity</h2>
          <Link to="/admin/audit" className="text-xs text-primary hover:underline">
            Full audit log
          </Link>
        </div>
        {data.recentActivity.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">No admin actions recorded yet.</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {data.recentActivity.slice(0, 8).map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                <span className="flex items-center gap-2">
                  <Clock className="h-3 w-3 text-muted-foreground" aria-hidden />
                  <span className="font-medium">{entry.action}</span>
                  <span className="text-muted-foreground">{entry.actorEmail ?? "system"}</span>
                </span>
                <span className="text-muted-foreground">{timeAgo(entry.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-[11px] text-muted-foreground">
        <Freshness source="Demo outbox" fetchedAt={data.recentActivity[0]?.createdAt ?? null} />
        <span aria-hidden>·</span>
        <span>{data.outboxCount} captured emails</span>
        <span aria-hidden>·</span>
        <span>nothing is sent externally</span>
        <Button asChild size="sm" variant="ghost" className="ml-auto h-7 text-xs">
          <Link to="/admin/outbox">Open outbox</Link>
        </Button>
      </div>
      <p className="text-[10px] text-muted-foreground">Security check: {security.expiresAt ? `valid until ${new Date(security.expiresAt).toLocaleTimeString()}` : "required for sensitive actions"}.</p>
    </div>
  );
}
