import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Receipt, Search } from "lucide-react";
import { api } from "@/lib/api";
import type { TransactionItem } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingPanel } from "@/components/common/States";
import { CopyButton, Money, SimulatedTag, StatusPill } from "@/components/common/Primitives";
import { dateTime, shortAddress } from "@/lib/format";
import { cn } from "@/lib/utils";

const filters = [
  { key: "all", label: "All" },
  { key: "deposit", label: "Deposits" },
  { key: "withdrawal", label: "Withdrawals" },
  { key: "trade", label: "Trades" },
  { key: "ledger", label: "Balance changes" },
];

const statusHelp: Record<string, string> = {
  pending: "Waiting for a reviewer. It is not part of your available balance yet.",
  review: "Held for review, usually because a quote or payment detail needs checking.",
  approved: "Approved. For withdrawals, the payout is not confirmed yet.",
  payout_confirmed: "Payout confirmed on the test network. This is simulated.",
  declined: "Declined. Any reserved test balance was released.",
  rejected: "Rejected. No balance was credited.",
  open: "Still running. Settlement happens on the server at expiry.",
  won: "Settled in your favour. Payout was credited once.",
  lost: "Settled against the position. The stake was lost.",
  void: "Voided because the expiry price could not be verified. The stake was returned once.",
  active: "Active. Simulated entries post every 24 hours.",
  matured: "Matured. The remaining test principal was released.",
  settled: "Settled.",
  expired: "Expired without a payment.",
  awaiting_payment: "Waiting for a testnet payment to the address shown.",
};

export default function Transactions() {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<TransactionItem | null>(null);
  const transactions = useQuery({ queryKey: ["transactions"], queryFn: () => api.get<{ items: TransactionItem[] }>("/api/transactions"), refetchInterval: 20_000 });

  const all = useMemo(() => transactions.data?.items ?? [], [transactions.data]);

  const items = useMemo(() => {
    let list = all;
    if (filter === "ledger") list = list.filter((item) => item.type === "ledger" && !["deposit_credit", "withdrawal_payout", "withdrawal_reserve"].includes(item.kind));
    else if (filter !== "all") list = list.filter((item) => item.type === filter);
    const text = query.trim().toLowerCase();
    if (text) list = list.filter((item) => `${item.title} ${item.detail ?? ""} ${item.refId ?? ""} ${item.txHash ?? ""}`.toLowerCase().includes(text));
    return list;
  }, [all, filter, query]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: all.length };
    for (const entry of filters) {
      if (entry.key === "all") continue;
      map[entry.key] = entry.key === "ledger"
        ? all.filter((item) => item.type === "ledger" && !["deposit_credit", "withdrawal_payout", "withdrawal_reserve"].includes(item.kind)).length
        : all.filter((item) => item.type === entry.key).length;
    }
    return map;
  }, [all]);

  if (transactions.isLoading) return <LoadingPanel label="Loading activity" rows={5} />;
  if (transactions.isError) return <ErrorState message="Activity could not load." onRetry={() => transactions.refetch()} />;

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Everything that moved</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">Activity</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Deposits, withdrawals, trades, plan results and balance changes in one ledger view. Every row is a simulated staging record.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="scrollbar-thin -mx-1 flex gap-1.5 overflow-x-auto px-1" role="tablist" aria-label="Filter activity">
          {filters.map((entry) => (
            <button
              key={entry.key}
              role="tab"
              aria-selected={filter === entry.key}
              onClick={() => setFilter(entry.key)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs transition-colors",
                filter === entry.key ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {entry.label} <span className="text-[10px] opacity-70">{counts[entry.key] ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search activity" className="h-10 pl-9" aria-label="Search activity" />
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState title="Nothing here yet" description="Activity appears after a deposit, trade, plan result or adjustment." icon={Receipt} />
      ) : (
        <>
          <div className="panel hidden overflow-x-auto md:block">
            <table className="data-table min-w-[760px]">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Type</th>
                  <th scope="col">Detail</th>
                  <th scope="col" className="text-right">Amount</th>
                  <th scope="col">Status</th>
                  <th scope="col" aria-label="Details" />
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/30">
                    <td className="whitespace-nowrap text-xs text-muted-foreground">{dateTime(item.createdAt)}</td>
                    <td>
                      <span className="text-sm">{item.title}</span>
                      {item.type === "trade" ? <SimulatedTag label="Simulated" className="ml-2" /> : null}
                    </td>
                    <td className="max-w-[320px] truncate text-xs text-muted-foreground">{item.detail ?? "—"}</td>
                    <td className="text-right">
                      {item.amountUsd === 0 ? <span className="text-[11px] text-muted-foreground">No change</span> : <Money value={item.amountUsd} sign colorize />}
                    </td>
                    <td>
                      <StatusPill status={item.status} />
                    </td>
                    <td>
                      <Button variant="ghost" size="sm" onClick={() => setSelected(item)} aria-label={`Details for ${item.title}`}>
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card md:hidden">
            {items.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => setSelected(item)} className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/30">
                  <div className="min-w-0">
                    <p className="truncate text-sm">{item.title}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{dateTime(item.createdAt)}</p>
                    <div className="mt-1.5"><StatusPill status={item.status} /></div>
                  </div>
                  <div className="shrink-0 text-right">
                    {item.amountUsd === 0 ? <span className="text-[11px] text-muted-foreground">No change</span> : <Money value={item.amountUsd} sign colorize className="text-sm" />}
                    <p className="mt-1 text-[10px] text-primary">Details</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle className="text-base">{selected.title}</DialogTitle>
              </DialogHeader>
              <dl className="space-y-2.5 text-sm">
                {[
                  ["Amount", <Money key="amount" value={selected.amountUsd} sign colorize />],
                  ["Status", <StatusPill key="status" status={selected.status} />],
                  ["What this means", statusHelp[selected.status] ?? "A simulated staging record."],
                  ["Recorded", dateTime(selected.createdAt)],
                  ["Detail", selected.detail ?? "—"],
                  ["Reference", selected.refId ? <span key="ref" className="inline-flex items-center gap-1.5 font-mono text-[11px]">{selected.refId}<CopyButton value={selected.refId} label="Copy" /></span> : "—"],
                  ["Transaction hash", selected.txHash ? <span key="tx" className="inline-flex items-center gap-1.5 font-mono text-[11px]">{shortAddress(selected.txHash, 12, 8)}<CopyButton value={selected.txHash} label="Copy" /></span> : "—"],
                  [
                    "Locked quote",
                    selected.quote ? (
                      <span key="quote">
                        ${selected.quote.price.toLocaleString("en-US", { maximumFractionDigits: 8 })} · {selected.quote.source} · {dateTime(selected.quote.fetchedAt)}
                      </span>
                    ) : (
                      "—"
                    ),
                  ],
                ].map(([label, value]) => (
                  <div key={String(label)} className="flex items-start justify-between gap-4 border-b border-border/60 pb-2 last:border-0">
                    <dt className="shrink-0 text-muted-foreground">{label}</dt>
                    <dd className="max-w-[62%] break-words text-right">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-[11px] leading-relaxed text-muted-foreground">This receipt reflects simulated staging records only. No real funds moved.</p>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
