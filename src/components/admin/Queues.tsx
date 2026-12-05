import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, ExternalLink, Loader2, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { AdminDeposit, AdminWithdrawal } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, ErrorState, InlineError, LoadingPanel } from "@/components/common/States";
import { CopyButton, Money, StatusPill } from "@/components/common/Primitives";
import { Field } from "@/components/common/Primitives";
import { ReasonDialog, handleAdminError, useAdminSecurity } from "@/components/admin/shared";
import { cryptoAmount, dateTime, shortAddress } from "@/lib/format";
import { cn } from "@/lib/utils";

function useAdminRefresh() {
  const queryClient = useQueryClient();
  return () => {
    for (const key of ["admin-deposits", "admin-withdrawals", "admin-overview", "admin-exceptions", "dashboard", "transactions", "balance"]) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };
}

type DepositException = {
  id: string;
  created_at: number;
  reason: string;
  network: string;
  asset: string;
  to_address: string;
  resolved_at: number | null;
  resolution?: string | null;
};

export function DepositsSection() {
  const security = useAdminSecurity();
  const refresh = useAdminRefresh();
  const [filter, setFilter] = useState("pending");
  const [rejecting, setRejecting] = useState<AdminDeposit | null>(null);
  const [adjusting, setAdjusting] = useState<AdminDeposit | null>(null);
  const [error, setError] = useState<string | null>(null);

  const deposits = useQuery({
    queryKey: ["admin-deposits", filter],
    queryFn: () => api.get<{ deposits: AdminDeposit[] }>(`/api/admin/deposits${filter === "all" ? "" : `?status=${filter}`}`),
    refetchInterval: 10_000,
  });
  const exceptions = useQuery({ queryKey: ["admin-exceptions"], queryFn: () => api.get<{ exceptions: DepositException[] }>("/api/admin/deposit-exceptions"), refetchInterval: 15_000 });

  const approve = useMutation({
    mutationFn: (deposit: AdminDeposit) => api.post(`/api/admin/deposits/${deposit.id}/approve`, {}),
    onSuccess: () => {
      toast.success("Deposit credited", { description: "Balance updated once at the locked quote." });
      setError(null);
      refresh();
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const reprice = useMutation({
    mutationFn: (deposit: AdminDeposit) => api.post(`/api/admin/deposits/${deposit.id}/reprice`, {}),
    onSuccess: () => {
      toast.success("Quote refreshed");
      setError(null);
      refresh();
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const reject = useMutation({
    mutationFn: ({ deposit, reason }: { deposit: AdminDeposit; reason: string }) => api.post(`/api/admin/deposits/${deposit.id}/reject`, { reason }),
    onSuccess: () => {
      toast.success("Deposit rejected");
      setRejecting(null);
      setError(null);
      refresh();
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const adjust = useMutation({
    mutationFn: ({ deposit, reason, amountUsd }: { deposit: AdminDeposit; reason: string; amountUsd?: number }) =>
      api.post(`/api/admin/deposits/${deposit.id}/adjust-usd`, { amountUsd, reason }),
    onSuccess: () => {
      toast.success("Locked USD value updated");
      setAdjusting(null);
      setError(null);
      refresh();
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const resolveException = useMutation({
    mutationFn: ({ id, resolution }: { id: string; resolution: string }) => api.post(`/api/admin/deposit-exceptions/${id}/resolve`, { resolution }),
    onSuccess: () => {
      toast.success("Exception resolved");
      refresh();
      exceptions.refetch();
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const list = deposits.data?.deposits ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Deposit review</h2>
          <p className="text-xs text-muted-foreground">Approve credits the rightful account once, using the USD value locked at first verification.</p>
        </div>
        <div className="flex flex-wrap gap-1">
          {[
            ["pending", "Pending"],
            ["review", "In review"],
            ["approved", "Credited"],
            ["all", "All"],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={cn("rounded-full border px-2.5 py-1 text-xs", filter === key ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground")}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <InlineError message={error} />

      {deposits.isLoading ? (
        <LoadingPanel label="Loading deposits" />
      ) : deposits.isError ? (
        <ErrorState message="Deposits could not load." onRetry={() => deposits.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState title="No deposits in this view" description="Pending and review deposits appear here for approval." />
      ) : (
        <>
        <div className="panel hidden overflow-x-auto md:block">
          <table className="data-table min-w-[980px]">
            <thead>
              <tr>
                <th>Requested</th>
                <th>User</th>
                <th>Asset</th>
                <th>Received</th>
                <th>USD locked</th>
                <th>Quote</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((deposit) => (
                <tr key={deposit.id}>
                  <td className="whitespace-nowrap text-xs text-muted-foreground">{dateTime(deposit.createdAt)}</td>
                  <td>
                    <p className="text-xs font-medium">{deposit.userName}</p>
                    <p className="text-[11px] text-muted-foreground">{deposit.userEmail}</p>
                  </td>
                  <td>
                    <p className="text-xs font-medium">{deposit.asset}</p>
                    <p className="text-[10px] text-muted-foreground">{deposit.networkLabel}</p>
                    <p className="font-mono text-[10px] text-muted-foreground">{shortAddress(deposit.address, 8, 6)}</p>
                  </td>
                  <td className="figure text-xs">{deposit.amountCrypto ? cryptoAmount(deposit.amountCrypto) : "—"}</td>
                  <td>
                    <Money value={deposit.amountUsd} />
                    {deposit.reviewReason ? <p className="max-w-[180px] text-[10px] text-warning">{deposit.reviewReason}</p> : null}
                  </td>
                  <td className="max-w-[160px] text-[10px] text-muted-foreground">
                    {deposit.quote ? (
                      <>
                        ${deposit.quote.price.toLocaleString("en-US", { maximumFractionDigits: 8 })}
                        <br />
                        {deposit.quote.source} · {dateTime(deposit.quote.fetchedAt)}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    <StatusPill status={deposit.status} />
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {deposit.status === "pending" ? (
                        <Button size="sm" className="h-7 px-2 text-xs" disabled={approve.isPending} onClick={() => approve.mutate(deposit)}>
                          <Check className="mr-1 h-3 w-3" aria-hidden /> Approve
                        </Button>
                      ) : null}
                      {deposit.status === "review" ? (
                        <>
                          <Button size="sm" variant="outline" className="h-7 px-2 text-xs" disabled={reprice.isPending} onClick={() => reprice.mutate(deposit)}>
                            <RefreshCw className="mr-1 h-3 w-3" aria-hidden /> Re-price
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setAdjusting(deposit)}>
                            Set USD
                          </Button>
                        </>
                      ) : null}
                      {["pending", "review"].includes(deposit.status) ? (
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-destructive" onClick={() => setRejecting(deposit)}>
                          <X className="mr-1 h-3 w-3" aria-hidden /> Reject
                        </Button>
                      ) : null}
                      {deposit.txHash ? <CopyButton value={deposit.txHash} label="Tx" /> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="divide-y divide-border md:hidden">
          {list.map((deposit) => (
            <li key={deposit.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{deposit.userName}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{deposit.userEmail}</p>
                </div>
                <StatusPill status={deposit.status} />
              </div>
              <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Asset</dt>
                  <dd className="mt-0.5">{deposit.asset} · {deposit.networkLabel}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Received</dt>
                  <dd className="figure mt-0.5">{deposit.amountCrypto ? cryptoAmount(deposit.amountCrypto) : "—"}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">USD locked</dt>
                  <dd className="mt-0.5"><Money value={deposit.amountUsd} /></dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Requested</dt>
                  <dd className="mt-0.5 text-muted-foreground">{dateTime(deposit.createdAt)}</dd>
                </div>
              </dl>
              {deposit.reviewReason ? <p className="mt-2 text-[10px] text-warning">{deposit.reviewReason}</p> : null}
              <div className="mt-3 flex flex-wrap gap-1">
                {deposit.status === "pending" ? (
                  <Button size="sm" className="h-8 px-2 text-xs" disabled={approve.isPending} onClick={() => approve.mutate(deposit)}>
                    <Check className="mr-1 h-3 w-3" aria-hidden /> Approve
                  </Button>
                ) : null}
                {deposit.status === "review" ? (
                  <>
                    <Button size="sm" variant="outline" className="h-8 px-2 text-xs" disabled={reprice.isPending} onClick={() => reprice.mutate(deposit)}>
                      <RefreshCw className="mr-1 h-3 w-3" aria-hidden /> Re-price
                    </Button>
                    <Button size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => setAdjusting(deposit)}>
                      Set USD
                    </Button>
                  </>
                ) : null}
                {["pending", "review"].includes(deposit.status) ? (
                  <Button size="sm" variant="ghost" className="h-8 px-2 text-xs text-destructive" onClick={() => setRejecting(deposit)}>
                    <X className="mr-1 h-3 w-3" aria-hidden /> Reject
                  </Button>
                ) : null}
                {deposit.txHash ? <CopyButton value={deposit.txHash} label="Tx" /> : null}
              </div>
            </li>
          ))}
        </ul>
        </>
      )}

      <section className="panel">
        <div className="panel-header">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle className="h-4 w-4 text-warning" aria-hidden /> Exception queue
          </h2>
          <span className="text-xs text-muted-foreground">{exceptions.data?.exceptions.filter((entry) => !entry.resolved_at).length ?? 0} open</span>
        </div>
        {(exceptions.data?.exceptions.length ?? 0) === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">No unmatched payments. Wrong-network, wrong-asset and unknown-address payments land here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[760px]">
              <thead>
                <tr>
                  <th>Seen</th>
                  <th>Reason</th>
                  <th>Network / asset</th>
                  <th>Destination</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {exceptions.data!.exceptions.map((exception) => (
                  <tr key={exception.id}>
                    <td className="whitespace-nowrap text-xs text-muted-foreground">{dateTime(exception.created_at)}</td>
                    <td className="text-xs">{exception.reason.replace(/_/g, " ")}</td>
                    <td className="text-xs text-muted-foreground">
                      {exception.network} · {exception.asset}
                    </td>
                    <td className="font-mono text-[10px] text-muted-foreground">{shortAddress(exception.to_address, 8, 6)}</td>
                    <td>
                      <StatusPill status={exception.resolved_at ? "approved" : "pending"} label={exception.resolved_at ? "Resolved" : "Open"} />
                    </td>
                    <td>
                      {!exception.resolved_at ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => resolveException.mutate({ id: exception.id, resolution: "Reviewed by Super Admin" })}
                        >
                          Mark resolved
                        </Button>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">{exception.resolution}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ReasonDialog
        open={Boolean(rejecting)}
        onOpenChange={(open) => !open && setRejecting(null)}
        title="Reject deposit"
        description="No balance is credited. The reason is shown to the member."
        confirmLabel="Reject deposit"
        destructive
        busy={reject.isPending}
        error={error}
        onSubmit={({ reason }) => rejecting && reject.mutate({ deposit: rejecting, reason })}
      />
      <ReasonDialog
        open={Boolean(adjusting)}
        onOpenChange={(open) => !open && setAdjusting(null)}
        title="Set the locked USD value"
        description="Only use this after checking the payment evidence. It is recorded in the audit log."
        confirmLabel="Save USD value"
        withAmount
        busy={adjust.isPending}
        error={error}
        onSubmit={({ reason, amountUsd }) => adjusting && adjust.mutate({ deposit: adjusting, reason, amountUsd })}
      />
    </div>
  );
}

export function WithdrawalsSection() {
  const security = useAdminSecurity();
  const refresh = useAdminRefresh();
  const [filter, setFilter] = useState("pending");
  const [declining, setDeclining] = useState<AdminWithdrawal | null>(null);
  const [paying, setPaying] = useState<AdminWithdrawal | null>(null);
  const [txHash, setTxHash] = useState("");
  const [error, setError] = useState<string | null>(null);

  const withdrawals = useQuery({
    queryKey: ["admin-withdrawals", filter],
    queryFn: () => api.get<{ withdrawals: AdminWithdrawal[] }>(`/api/admin/withdrawals${filter === "all" ? "" : `?status=${filter}`}`),
    refetchInterval: 10_000,
  });

  const approve = useMutation({
    mutationFn: (withdrawal: AdminWithdrawal) => api.post(`/api/admin/withdrawals/${withdrawal.id}/approve`, {}),
    onSuccess: () => {
      toast.success("Withdrawal approved", { description: "Funds stay reserved until payout is confirmed." });
      setError(null);
      refresh();
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const decline = useMutation({
    mutationFn: ({ withdrawal, reason }: { withdrawal: AdminWithdrawal; reason: string }) => api.post(`/api/admin/withdrawals/${withdrawal.id}/decline`, { reason }),
    onSuccess: () => {
      toast.success("Withdrawal declined", { description: "The reserved amount was released." });
      setDeclining(null);
      setError(null);
      refresh();
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const payout = useMutation({
    mutationFn: ({ withdrawal, hash }: { withdrawal: AdminWithdrawal; hash: string }) => api.post(`/api/admin/withdrawals/${withdrawal.id}/payout`, { txHash: hash }),
    onSuccess: () => {
      toast.success("Payout confirmed", { description: "Reserved funds were settled and the member notified." });
      setPaying(null);
      setTxHash("");
      setError(null);
      refresh();
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const list = withdrawals.data?.withdrawals ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Withdrawal review</h2>
          <p className="text-xs text-muted-foreground">Approval and payout confirmation are separate events. Declining releases the reservation.</p>
        </div>
        <div className="flex flex-wrap gap-1">
          {[
            ["pending", "Awaiting review"],
            ["approved", "Payout pending"],
            ["payout_confirmed", "Paid"],
            ["all", "All"],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={cn("rounded-full border px-2.5 py-1 text-xs", filter === key ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground")}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <InlineError message={error} />

      {withdrawals.isLoading ? (
        <LoadingPanel label="Loading withdrawals" />
      ) : withdrawals.isError ? (
        <ErrorState message="Withdrawals could not load." onRetry={() => withdrawals.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState title="No withdrawals in this view" description="Requests appear here as soon as a member submits their PIN." />
      ) : (
        <>
        <div className="panel hidden overflow-x-auto md:block">
          <table className="data-table min-w-[900px]">
            <thead>
              <tr>
                <th>Requested</th>
                <th>User</th>
                <th>Destination</th>
                <th>Amount</th>
                <th>Payout</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((withdrawal) => (
                <tr key={withdrawal.id}>
                  <td className="whitespace-nowrap text-xs text-muted-foreground">{dateTime(withdrawal.requestedAt)}</td>
                  <td>
                    <p className="text-xs font-medium">{withdrawal.userName}</p>
                    <p className="text-[11px] text-muted-foreground">{withdrawal.userEmail}</p>
                  </td>
                  <td className="font-mono text-[10px]">{shortAddress(withdrawal.destination, 10, 6)}</td>
                  <td>
                    <Money value={withdrawal.amountUsd} />
                    <p className="text-[10px] text-muted-foreground">fee ${withdrawal.feeUsd.toFixed(2)}</p>
                  </td>
                  <td>
                    <Money value={withdrawal.netUsd} />
                  </td>
                  <td>
                    <StatusPill status={withdrawal.status} />
                    {withdrawal.declineReason ? <p className="max-w-[150px] text-[10px] text-muted-foreground">{withdrawal.declineReason}</p> : null}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {withdrawal.status === "pending" ? (
                        <>
                          <Button size="sm" className="h-7 px-2 text-xs" disabled={approve.isPending} onClick={() => approve.mutate(withdrawal)}>
                            Approve
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-destructive" onClick={() => setDeclining(withdrawal)}>
                            Decline
                          </Button>
                        </>
                      ) : null}
                      {withdrawal.status === "approved" ? (
                        <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setPaying(withdrawal)}>
                          Confirm payout
                        </Button>
                      ) : null}
                      {withdrawal.payoutTxHash ? <CopyButton value={withdrawal.payoutTxHash} label="Tx" /> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="divide-y divide-border md:hidden">
          {list.map((withdrawal) => (
            <li key={withdrawal.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{withdrawal.userName}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{withdrawal.userEmail}</p>
                </div>
                <StatusPill status={withdrawal.status} />
              </div>
              <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Amount</dt>
                  <dd className="mt-0.5"><Money value={withdrawal.amountUsd} /> <span className="text-[10px] text-muted-foreground">fee ${withdrawal.feeUsd.toFixed(2)}</span></dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Payout</dt>
                  <dd className="mt-0.5"><Money value={withdrawal.netUsd} /></dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Destination</dt>
                  <dd className="mt-0.5 break-all font-mono text-[10px]">{shortAddress(withdrawal.destination, 12, 8)}</dd>
                </div>
              </dl>
              {withdrawal.declineReason ? <p className="mt-2 text-[10px] text-muted-foreground">{withdrawal.declineReason}</p> : null}
              <div className="mt-3 flex flex-wrap gap-1">
                {withdrawal.status === "pending" ? (
                  <>
                    <Button size="sm" className="h-8 px-2 text-xs" disabled={approve.isPending} onClick={() => approve.mutate(withdrawal)}>
                      Approve
                    </Button>
                    <Button size="sm" variant="ghost" className="h-8 px-2 text-xs text-destructive" onClick={() => setDeclining(withdrawal)}>
                      Decline
                    </Button>
                  </>
                ) : null}
                {withdrawal.status === "approved" ? (
                  <Button size="sm" variant="outline" className="h-8 px-2 text-xs" onClick={() => setPaying(withdrawal)}>
                    Confirm payout
                  </Button>
                ) : null}
                {withdrawal.payoutTxHash ? <CopyButton value={withdrawal.payoutTxHash} label="Tx" /> : null}
              </div>
            </li>
          ))}
        </ul>
        </>
      )}

      <ReasonDialog
        open={Boolean(declining)}
        onOpenChange={(open) => !open && setDeclining(null)}
        title="Decline withdrawal"
        description="The reserved amount is released back to available balance."
        confirmLabel="Decline and release"
        destructive
        busy={decline.isPending}
        error={error}
        onSubmit={({ reason }) => declining && decline.mutate({ withdrawal: declining, reason })}
      />

      <Dialog open={Boolean(paying)} onOpenChange={(open) => !open && setPaying(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Confirm the demo payout</DialogTitle>
            <DialogDescription>
              Only confirm after the testnet transfer is recorded. This settles {paying ? `$${paying.netUsd.toFixed(2)} USDT` : "the payout"} and clears the
              reservation.
            </DialogDescription>
          </DialogHeader>
          <Field label="Testnet transaction hash" htmlFor="payout-hash">
            <Input id="payout-hash" value={txHash} onChange={(event) => setTxHash(event.target.value)} placeholder="TESTNET-…" className="font-mono text-sm" />
          </Field>
          <InlineError message={error} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPaying(null)}>
              Cancel
            </Button>
            <Button disabled={payout.isPending || txHash.trim().length < 8} onClick={() => paying && payout.mutate({ withdrawal: paying, hash: txHash })}>
              {payout.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <ExternalLink className="mr-2 h-4 w-4" aria-hidden />}
              Confirm payout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
