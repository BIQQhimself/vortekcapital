import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Loader2, Search, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { AdminUserDetail, User } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, InlineError, LoadingPanel } from "@/components/common/States";
import { Money, SimulatedTag, StatusPill } from "@/components/common/Primitives";
import { ReasonDialog, handleAdminError, useAdminSecurity } from "@/components/admin/shared";
import { dateOnly, dateTime, initials, shortAddress } from "@/lib/format";
import { cn } from "@/lib/utils";

export function UsersSection() {
  const security = useAdminSecurity();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [resettingPin, setResettingPin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const users = useQuery({ queryKey: ["admin-users", query], queryFn: () => api.get<{ users: User[] }>(`/api/admin/users?q=${encodeURIComponent(query)}`) });
  const detail = useQuery({
    queryKey: ["admin-user", selectedId],
    queryFn: () => api.get<{ user: AdminUserDetail }>(`/api/admin/users/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    queryClient.invalidateQueries({ queryKey: ["admin-user", selectedId] });
    queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const adjust = useMutation({
    mutationFn: ({ reason, amountUsd }: { reason: string; amountUsd?: number }) =>
      api.post(`/api/admin/users/${selectedId}/adjust`, { amountUsd, reason }),
    onSuccess: () => {
      toast.success("Balance adjusted", { description: "Actor, reason, timestamp and before/after balances were recorded." });
      setAdjusting(false);
      setError(null);
      refresh();
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const pinReset = useMutation({
    mutationFn: ({ required, reason }: { required: boolean; reason: string }) =>
      api.post(`/api/admin/users/${selectedId}/pin-reset`, { required, reason }),
    onSuccess: (_, variables) => {
      toast.success(variables.required ? "PIN reset started" : "PIN reset cancelled", {
        description: variables.required ? "The member must choose a new PIN privately in Settings." : undefined,
      });
      setResettingPin(false);
      setError(null);
      refresh();
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const selected = detail.data?.user;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">User management</h2>
          <p className="text-xs text-muted-foreground">Search a member to see balances, activity, support history and adjustments.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or email" className="h-10 pl-9" aria-label="Search users" />
        </div>
      </div>

      <InlineError message={error} />

      <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
        <section className="panel overflow-hidden">
          <div className="panel-header">
            <h3 className="text-sm font-semibold">Accounts</h3>
            <span className="text-xs text-muted-foreground">{users.data?.users.length ?? 0} shown</span>
          </div>
          {users.isLoading ? (
            <div className="p-4">
              <LoadingPanel label="Loading users" rows={4} />
            </div>
          ) : users.isError ? (
            <div className="p-4">
              <ErrorState message="Users could not load." onRetry={() => users.refetch()} />
            </div>
          ) : (users.data?.users.length ?? 0) === 0 ? (
            <div className="p-4">
              <EmptyState title="No accounts match" description="Try a different search." icon={UserRound} compact />
            </div>
          ) : (
            <ul className="max-h-[560px] divide-y divide-border/70 overflow-y-auto">
              {users.data!.users.map((user) => (
                <li key={user.id}>
                  <button
                    onClick={() => setSelectedId(user.id)}
                    className={cn("flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/30", selectedId === user.id && "bg-primary/[0.06]")}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold">{initials(user.fullName)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium">{user.fullName}</span>
                        {user.role === "admin" ? <ShieldCheck className="h-3 w-3 text-primary" aria-label="Super Admin" /> : null}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">{user.email}</span>
                    </span>
                    <span className="text-right">
                      <Money value={user.availableUsd} className="text-xs" />
                      <span className="block text-[10px] text-muted-foreground">joined {dateOnly(user.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          {!selectedId ? (
            <div className="p-4">
              <EmptyState title="Select an account" description="Balances, audit trail and support history appear here." icon={UserRound} />
            </div>
          ) : detail.isLoading ? (
            <div className="p-4">
              <LoadingPanel label="Loading user" rows={4} />
            </div>
          ) : !selected ? (
            <div className="p-4">
              <ErrorState message="User could not load." onRetry={() => detail.refetch()} />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold">{selected.fullName}</h3>
                    {selected.role === "admin" ? <StatusPill status="approved" label="Super Admin" /> : <StatusPill status="open" label="Member" />}
                    <SimulatedTag label="Demo balance" />
                  </div>
                  <p className="text-[11px] text-muted-foreground">{selected.email} · joined {dateOnly(selected.createdAt)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => setAdjusting(true)}>
                    Adjust balance
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setResettingPin(true)}>
                    <KeyRound className="mr-1.5 h-3.5 w-3.5" aria-hidden /> PIN reset
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-b border-border px-4 py-3 sm:grid-cols-4">
                {[
                  { label: "Available", value: selected.availableUsd },
                  { label: "Reserved", value: selected.reservedUsd },
                  { label: "PIN", value: selected.pinSet ? "Set" : "Not set" },
                  { label: "Reset pending", value: selected.pinResetRequired ? "Yes" : "No" },
                ].map((item) => (
                  <div key={item.label}>
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                    <p className="mt-0.5 text-sm font-medium">{typeof item.value === "number" ? <Money value={item.value} /> : item.value}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 p-4 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-xs font-semibold">Adjustments</p>
                  {selected.adjustments.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No adjustments recorded.</p>
                  ) : (
                    <ul className="space-y-2">
                      {selected.adjustments.slice(0, 6).map((entry) => (
                        <li key={entry.id} className="rounded-lg border border-border bg-surface px-2.5 py-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <Money value={entry.amountUsd} sign colorize />
                            <span className="text-[10px] text-muted-foreground">{dateTime(entry.createdAt)}</span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">{entry.reason}</p>
                          <p className="text-[10px] text-muted-foreground">balance after ${entry.balanceAfterUsd.toFixed(2)}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold">Recent ledger</p>
                  <ul className="space-y-1.5">
                    {selected.ledger.slice(0, 7).map((entry) => (
                      <li key={entry.id} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate text-muted-foreground">{entry.kind.replace(/_/g, " ")}</span>
                        <Money value={entry.amountUsd} sign colorize className="text-[11px]" />
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold">Deposits</p>
                  {selected.deposits.length === 0 ? (
                    <p className="text-xs text-muted-foreground">None.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {selected.deposits.slice(0, 5).map((deposit) => (
                        <li key={deposit.id} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-muted-foreground">
                            {deposit.amount_crypto ?? "—"} {deposit.asset}
                          </span>
                          <span className="flex items-center gap-2">
                            <Money value={deposit.amount_usd_cents ? deposit.amount_usd_cents / 100 : null} className="text-[11px]" />
                            <StatusPill status={deposit.status} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold">Withdrawals</p>
                  {selected.withdrawals.length === 0 ? (
                    <p className="text-xs text-muted-foreground">None.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {selected.withdrawals.slice(0, 5).map((withdrawal) => (
                        <li key={withdrawal.id} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-muted-foreground">{shortAddress(withdrawal.id, 6, 4)}</span>
                          <span className="flex items-center gap-2">
                            <Money value={withdrawal.amount_usd_cents / 100} className="text-[11px]" />
                            <StatusPill status={withdrawal.status} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <p className="mb-2 text-xs font-semibold">Support history</p>
                  {selected.supportThreads.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No conversations.</p>
                  ) : (
                    <ul className="flex flex-wrap gap-2">
                      {selected.supportThreads.map((thread) => (
                        <li key={thread.id} className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px]">
                          {thread.subject}
                          <span className="ml-1.5 text-muted-foreground">{thread.status}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      <ReasonDialog
        open={adjusting}
        onOpenChange={setAdjusting}
        title="Adjust demo balance"
        description="Positive credits or negative debits. A reason is required and the before/after balances are recorded. Available balance can never go negative."
        confirmLabel="Apply adjustment"
        withAmount
        busy={adjust.isPending}
        error={error}
        onSubmit={({ reason, amountUsd }) => adjust.mutate({ reason, amountUsd })}
      />

      <ReasonDialog
        open={resettingPin}
        onOpenChange={setResettingPin}
        title={selected?.pinResetRequired ? "Cancel PIN reset" : "Start PIN reset"}
        description="The member chooses the new PIN privately in Settings. Staff never see or set it."
        confirmLabel={selected?.pinResetRequired ? "Cancel reset" : "Start reset"}
        busy={pinReset.isPending}
        error={error}
        onSubmit={({ reason }) => pinReset.mutate({ required: !selected?.pinResetRequired, reason })}
      />

      {detail.isFetching && selected ? (
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> refreshing
        </p>
      ) : null}
    </div>
  );
}
