import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { AlertTriangle, CheckCircle2, Clock, Copy as CopyIcon, FlaskConical, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import type { CoinOption, Deposit } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, CopyButton, Money, SimulatedTag, StatusPill } from "@/components/common/Primitives";
import { EmptyState, InlineError, InlineNote, LoadingPanel } from "@/components/common/States";
import { cryptoAmount, dateTime, shortAddress } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function DepositPage() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const options = useQuery({ queryKey: ["deposit-options"], queryFn: () => api.get<{ coins: CoinOption[] }>("/api/deposits/options") });
  const deposits = useQuery({
    queryKey: ["deposits"],
    queryFn: () => api.get<{ deposits: Deposit[] }>("/api/deposits"),
    refetchInterval: (query) => {
      const list = query.state.data?.deposits ?? [];
      return list.some((deposit) => ["awaiting_payment", "pending", "review"].includes(deposit.status)) ? 5000 : false;
    },
  });

  const active = useMemo(() => deposits.data?.deposits.find((deposit) => deposit.id === selected) ?? null, [deposits.data, selected]);

  useEffect(() => {
    if (!active) {
      setQr(null);
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(active.address, { margin: 1, width: 320, color: { dark: "#0b0e11", light: "#ffffff" } })
      .then((url) => !cancelled && setQr(url))
      .catch(() => !cancelled && setQr(null));
    return () => {
      cancelled = true;
    };
  }, [active]);

  const create = useMutation({
    mutationFn: (coin: CoinOption) => api.post<{ deposit: Deposit }>("/api/deposits", { asset: coin.asset, network: coin.network }),
    onSuccess: (result) => {
      setSelected(result.deposit.id);
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["deposits"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (caught) => setError(errorMessage(caught)),
  });

  const simulate = useMutation({
    mutationFn: ({ deposit, amount }: { deposit: Deposit; amount: string }) =>
      api.post<{ matched: boolean; deposit: Deposit | null; exception: string | null }>(`/api/deposits/${deposit.id}/simulate-payment`, { amountCrypto: amount }),
    onSuccess: (result) => {
      if (result.exception) {
        toast.error("Payment routed to the exception queue", { description: result.exception.replace(/_/g, " ") });
      } else {
        toast.success("Test payment detected", { description: "It is pending until a reviewer credits it." });
      }
      queryClient.invalidateQueries({ queryKey: ["deposits"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (caught) => setError(errorMessage(caught)),
  });

  const coins = options.data?.coins ?? [];
  const activeCoin = coins.find((coin) => coin.asset === active?.asset && coin.network === active?.network);
  const testAmount = active ? amounts[active.id] ?? (active.asset === "BTC" ? "0.002" : active.asset === "USDT" ? "250" : "2") : "";

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Fund your test account</p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">Deposit</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Each request gets its own testnet address. We match the payment, lock a USD quote at first verification and hold it as Pending until a
          reviewer credits your balance.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-warning/25 bg-warning/5 px-4 py-3 text-xs text-warning">
        <FlaskConical className="h-4 w-4" aria-hidden />
        Testnet only. These addresses accept simulated payments; no mainnet funds are accepted or moved.
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.15fr]">
        <section className="panel" aria-labelledby="coin-heading">
          <div className="panel-header">
            <h2 id="coin-heading" className="text-sm font-semibold">
              1. Choose a coin and network
            </h2>
            <SimulatedTag label="3 enabled" />
          </div>
          {options.isLoading ? (
            <div className="p-4">
              <LoadingPanel label="Loading deposit options" rows={3} />
            </div>
          ) : (
            <div className="space-y-2 p-4">
              {coins.map((coin) => (
                <button
                  key={`${coin.asset}-${coin.network}`}
                  disabled={!coin.enabled}
                  data-testid={`coin-${coin.asset}`}
                  onClick={() => {
                    setSelected(null);
                    create.mutate(coin);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-3 text-left transition-colors",
                    coin.enabled ? "border-border hover:border-primary/40 hover:bg-muted/30" : "cursor-not-allowed border-border opacity-50",
                  )}
                >
                  <div>
                    <p className="text-sm font-semibold">
                      {coin.asset} <span className="font-normal text-muted-foreground">on {coin.networkLabel}</span>
                    </p>
                    <p className="text-[11px] text-muted-foreground">{coin.enabled ? `${coin.minConfirmations} confirmation required` : "Disabled by the Super Admin"}</p>
                  </div>
                  <span className="rounded border border-border px-2 py-1 text-[10px] uppercase tracking-wide text-muted-foreground">testnet</span>
                </button>
              ))}
              <InlineError message={error} />
              <InlineNote>
                Addresses are unique to each request and never reused. If the Super Admin changes coin settings later, this request keeps its original
                instructions.
              </InlineNote>
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="pay-heading">
          <div className="panel-header">
            <h2 id="pay-heading" className="text-sm font-semibold">
              2. Send the test payment
            </h2>
            {active ? <StatusPill status={active.status} /> : null}
          </div>
          {!active ? (
            <div className="p-4">
              <EmptyState title="No deposit request selected" description="Choose a coin on the left to generate a test address and QR code." icon={CopyIcon} />
            </div>
          ) : (
            <div className="panel-body space-y-4">
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="mx-auto w-[168px] shrink-0 rounded-lg bg-white p-2 sm:mx-0">
                  {qr ? <img src={qr} alt={`QR code for ${active.address}`} className="h-full w-full" /> : <div className="aspect-square animate-pulse rounded bg-slate-200" aria-hidden />}
                </div>
                <div className="min-w-0 flex-1 space-y-3">
                  <div>
                    <p className="muted-label">Network</p>
                    <p className="text-sm font-medium">{active.networkLabel}</p>
                  </div>
                  <div>
                    <p className="muted-label">Address</p>
                    <p className="mt-0.5 break-all font-mono text-[12px] leading-relaxed">{active.address}</p>
                    <CopyButton value={active.address} label="Copy address" />
                  </div>
                  <div>
                    <p className="muted-label">Request expires</p>
                    <p className="flex items-center gap-1.5 text-sm">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden /> {dateTime(active.expiresAt)}
                    </p>
                  </div>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-surface px-3 py-3 text-sm">
                <div>
                  <dt className="text-[11px] text-muted-foreground">Received</dt>
                  <dd className="figure mt-0.5">{active.amountCrypto ? cryptoAmount(active.amountCrypto, active.asset) : "—"}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">USD locked</dt>
                  <dd className="mt-0.5">
                    <Money value={active.amountUsd} />
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[11px] text-muted-foreground">Quote at first verification</dt>
                  <dd className="mt-0.5 text-xs">
                    {active.quote ? (
                      <>
                        <span className="figure">${active.quote.price.toLocaleString("en-US", { maximumFractionDigits: 8 })}</span> · {active.quote.source} ·{" "}
                        {dateTime(active.quote.fetchedAt)}
                        {active.quote.simulated ? " · simulated" : ""}
                      </>
                    ) : (
                      <span className="text-muted-foreground">No quote locked yet. If none is available, the deposit is held for review rather than guessing a rate.</span>
                    )}
                  </dd>
                </div>
              </dl>

              {active.status === "awaiting_payment" ? (
                <div className="rounded-lg border border-border bg-surface p-3">
                  <p className="flex items-center gap-1.5 text-xs font-medium">
                    <FlaskConical className="h-3.5 w-3.5 text-primary" aria-hidden /> Simulate an incoming test payment
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Uses the staging test-chain adapter. The server detects, verifies and prices it exactly like a real watcher would.
                  </p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <Field label={`Amount in ${active.asset}`} htmlFor="sim-amount">
                        <Input
                          id="sim-amount"
                          inputMode="decimal"
                          value={testAmount}
                          onChange={(event) => setAmounts({ ...amounts, [active.id]: event.target.value })}
                          className="h-10"
                        />
                      </Field>
                    </div>
                    <Button
                      variant="outline"
                      disabled={simulate.isPending}
                      data-testid="simulate-payment"
                      onClick={() => simulate.mutate({ deposit: active, amount: testAmount })}
                    >
                      {simulate.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                      Simulate payment
                    </Button>
                  </div>
                </div>
              ) : null}

              {active.status === "pending" ? (
                <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/5 p-3 text-xs text-warning">
                  <Clock className="mt-0.5 h-4 w-4" aria-hidden />
                  <p>
                    Pending. Your payment is matched and priced, but it is not part of your available balance until it is credited. You do not need to
                    do anything else.
                  </p>
                </div>
              ) : null}
              {active.status === "review" ? (
                <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/5 p-3 text-xs text-warning">
                  <AlertTriangle className="mt-0.5 h-4 w-4" aria-hidden />
                  <p>{active.reviewReason ?? "Held for review because no trustworthy quote was available."}</p>
                </div>
              ) : null}
              {active.status === "approved" ? (
                <div className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/5 p-3 text-xs text-success">
                  <CheckCircle2 className="mt-0.5 h-4 w-4" aria-hidden />
                  <p>Credited at the locked quote. The USD amount is now in your available balance.</p>
                </div>
              ) : null}
              {activeCoin ? null : null}
            </div>
          )}
        </section>
      </div>

      <section className="panel" aria-labelledby="history-heading">
        <div className="panel-header">
          <h2 id="history-heading" className="text-sm font-semibold">
            Deposit requests
          </h2>
          <span className="text-xs text-muted-foreground">{deposits.data?.deposits.length ?? 0} total</span>
        </div>
        {deposits.isLoading ? (
          <div className="p-4">
            <LoadingPanel label="Loading deposit requests" />
          </div>
        ) : (deposits.data?.deposits.length ?? 0) === 0 ? (
          <div className="p-4">
            <EmptyState title="No deposit requests yet" description="Create one above to see it tracked here." compact />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[720px]">
              <thead>
                <tr>
                  <th>Created</th>
                  <th>Asset</th>
                  <th>Received</th>
                  <th>USD</th>
                  <th>Address</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {deposits.data!.deposits.map((deposit) => (
                  <tr key={deposit.id} className="cursor-pointer hover:bg-muted/30" onClick={() => setSelected(deposit.id)}>
                    <td className="text-xs text-muted-foreground">{dateTime(deposit.createdAt)}</td>
                    <td>
                      <p className="font-medium">{deposit.asset}</p>
                      <p className="text-[11px] text-muted-foreground">{deposit.networkLabel}</p>
                    </td>
                    <td className="figure">{deposit.amountCrypto ? cryptoAmount(deposit.amountCrypto) : "—"}</td>
                    <td>
                      <Money value={deposit.amountUsd} />
                    </td>
                    <td className="font-mono text-[11px] text-muted-foreground">{shortAddress(deposit.address, 10, 6)}</td>
                    <td>
                      <StatusPill status={deposit.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
