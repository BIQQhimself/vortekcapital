import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import { api } from "@/lib/api";
import type { TransactionItem } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingPanel } from "@/components/common/States";
import { Money, SimulatedTag, StatusPill } from "@/components/common/Primitives";
import { dateTime, shortAddress } from "@/lib/format";
import { cn } from "@/lib/utils";

const filters = [
  { key: "all", label: "All" },
  { key: "deposit", label: "Deposits" },
  { key: "withdrawal", label: "Withdrawals" },
  { key: "trade", label: "Trades" },
  { key: "ledger", label: "Balance changes" },
];

export default function Transactions() {
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<TransactionItem | null>(null);
  const transactions = useQuery({ queryKey: ["transactions"], queryFn: () => api.get<{ items: TransactionItem[] }>("/api/transactions"), refetchInterval: 20_000 });

  const items = useMemo(() => {
    const list = transactions.data?.items ?? [];
    if (filter === "all") return list;
    if (filter === "ledger") return list.filter((item) => item.type === "ledger" && !["deposit_credit", "withdrawal_payout", "withdrawal_reserve"].includes(item.kind));
    return list.filter((item) => item.type === filter);
  }, [transactions.data, filter]);

  if (transactions.isLoading) return <LoadingPanel label="Loading activity" rows={5} />;
  if (transactions.isError) return <ErrorState message="Activity could not load." onRetry={() => transactions.refetch()} />;

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Everything that moved</p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">Activity</h1>
        <p className="mt-1 text-sm text-muted-foreground">Deposits, withdrawals, trades, plan results and balance changes in one ledger view.</p>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter activity">
        {filters.map((entry) => (
          <button
            key={entry.key}
            role="tab"
            aria-selected={filter === entry.key}
            onClick={() => setFilter(entry.key)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs",
              filter === entry.key ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState title="Nothing here yet" description="Activity appears after a deposit, trade, plan result or adjustment." icon={Receipt} />
      ) : (
        <div className="panel overflow-x-auto">
          <table className="data-table min-w-[760px]">
            <thead>
              <tr>
                <th>When</th>
                <th>Type</th>
                <th>Detail</th>
                <th>Amount</th>
                <th>Status</th>
                <th />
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
                  <td>
                    <Money value={item.amountUsd} sign colorize={item.amountUsd !== 0} />
                  </td>
                  <td>
                    <StatusPill status={item.status} />
                  </td>
                  <td>
                    <Button variant="ghost" size="sm" onClick={() => setSelected(item)}>
                      Details
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-md">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle className="text-base">{selected.title}</DialogTitle>
              </DialogHeader>
              <dl className="space-y-2.5 text-sm">
                {[
                  ["Amount", <Money key="amount" value={selected.amountUsd} sign colorize />],
                  ["Status", <StatusPill key="status" status={selected.status} />],
                  ["Recorded", dateTime(selected.createdAt)],
                  ["Detail", selected.detail ?? "—"],
                  ["Reference", selected.refId ?? "—"],
                  ["Transaction hash", selected.txHash ? shortAddress(selected.txHash, 12, 8) : "—"],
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
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="max-w-[62%] break-words text-right">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-[11px] text-muted-foreground">This receipt reflects simulated staging records only.</p>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
