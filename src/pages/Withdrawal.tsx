import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowUpFromLine, Info, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import type { PinStatus, Withdrawal } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Money, SimulatedTag, StatusPill } from "@/components/common/Primitives";
import { EmptyState, InlineError, InlineNote, LoadingPanel } from "@/components/common/States";
import { dateTime, shortAddress } from "@/lib/format";

type Options = {
  options: { asset: string; network: string; networkLabel: string; feeCents: number; minCents: number; maxCents: number; manualApproval: boolean };
  pin: PinStatus;
};

export default function WithdrawalPage() {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("100");
  const [destination, setDestination] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [setup, setSetup] = useState({ password: "", pin: "", confirm: "" });
  const [setupError, setSetupError] = useState<string | null>(null);

  const options = useQuery({ queryKey: ["withdrawal-options"], queryFn: () => api.get<Options>("/api/withdrawals/options") });
  const balance = useQuery({ queryKey: ["balance"], queryFn: () => api.get<{ availableUsd: number; reservedUsd: number; totalUsd: number }>("/api/balance") });
  const withdrawals = useQuery({ queryKey: ["withdrawals"], queryFn: () => api.get<{ withdrawals: Withdrawal[] }>("/api/withdrawals") });

  const config = options.data?.options;
  const amountNumber = Number(amount) || 0;
  const amountCents = Math.round(amountNumber * 100);
  const fee = config ? config.feeCents / 100 : 1;
  const net = Math.max(0, amountNumber - fee);
  const available = balance.data?.availableUsd ?? 0;

  const validation = useMemo(() => {
    if (!config) return null;
    if (amountCents < config.minCents) return `Minimum withdrawal is $${(config.minCents / 100).toFixed(2)}.`;
    if (amountCents > config.maxCents) return `Maximum per request is $${(config.maxCents / 100).toFixed(2)}.`;
    if (amountCents > Math.round(available * 100)) return "Amount is higher than your available balance.";
    return null;
  }, [amountCents, available, config]);

  const setPinMutation = useMutation({
    mutationFn: () => api.post<{ pin: PinStatus }>("/api/auth/pin", { pin: setup.pin, password: setup.password }),
    onSuccess: () => {
      toast.success("Withdrawal PIN saved", { description: "Choose it privately. Support can never see it." });
      setSetup({ password: "", pin: "", confirm: "" });
      setSetupError(null);
      queryClient.invalidateQueries({ queryKey: ["withdrawal-options"] });
      queryClient.invalidateQueries({ queryKey: ["session"] });
    },
    onError: (caught) => setSetupError(errorMessage(caught)),
  });

  const request = useMutation({
    mutationFn: () =>
      api.post<{ withdrawal: { id: string; netUsd: number } }>("/api/withdrawals", {
        amountUsd: amountNumber,
        destination: destination.trim(),
        pin,
      }),
    onSuccess: (result) => {
      toast.success("Withdrawal requested", { description: `$${result.withdrawal.netUsd.toFixed(2)} USDT expected after the network fee.` });
      setPin("");
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["withdrawals"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (caught) => setError(errorMessage(caught)),
  });

  const needsPin = options.data?.pin && (!options.data.pin.isSet || options.data.pin.resetRequired);

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Move funds out</p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">Withdraw</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Withdrawals run on USDT (TRC-20) testnet and are reviewed manually. The amount is reserved as soon as you submit, and released if the request
          is declined.
        </p>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1.05fr_1fr]">
        <section className="panel" aria-labelledby="pin-heading">
          <div className="panel-header">
            <h2 id="pin-heading" className="flex items-center gap-2 text-sm font-semibold">
              <KeyRound className="h-4 w-4 text-primary" aria-hidden /> Withdrawal PIN
            </h2>
            {options.data?.pin.isSet ? <StatusPill status="approved" label="PIN set" /> : <StatusPill status="pending" label="Not set" />}
          </div>
          <div className="panel-body space-y-3">
            {needsPin ? (
              <>
                <p className="text-sm text-muted-foreground">
                  {options.data?.pin.resetRequired
                    ? "Support started a reset. Choose a new 6-digit PIN privately below."
                    : "Set a 6-digit PIN before your first withdrawal. It is stored hashed and never shown to staff."}
                </p>
                <Field label="Account password" htmlFor="pin-password">
                  <Input id="pin-password" type="password" autoComplete="current-password" value={setup.password} onChange={(event) => setSetup({ ...setup, password: event.target.value })} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="New PIN" htmlFor="pin-new">
                    <Input id="pin-new" inputMode="numeric" maxLength={6} value={setup.pin} onChange={(event) => setSetup({ ...setup, pin: event.target.value.replace(/\D/g, "") })} />
                  </Field>
                  <Field label="Confirm PIN" htmlFor="pin-confirm">
                    <Input id="pin-confirm" inputMode="numeric" maxLength={6} value={setup.confirm} onChange={(event) => setSetup({ ...setup, confirm: event.target.value.replace(/\D/g, "") })} />
                  </Field>
                </div>
                <InlineError message={setupError} />
                <Button
                  disabled={setPinMutation.isPending || setup.pin.length !== 6 || setup.pin !== setup.confirm || !setup.password}
                  onClick={() => setPinMutation.mutate()}
                >
                  {setPinMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                  Save PIN
                </Button>
                <InlineNote>Never share this PIN in chat. Support will never ask for it.</InlineNote>
              </>
            ) : (
              <>
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-success" aria-hidden /> A PIN is set. Five incorrect attempts lock withdrawals for 15 minutes.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link to="/support">Contact support to reset</Link>
                  </Button>
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/settings">Change PIN in settings</Link>
                  </Button>
                </div>
              </>
            )}
          </div>
        </section>

        <section className="panel" aria-labelledby="request-heading">
          <div className="panel-header">
            <h2 id="request-heading" className="text-sm font-semibold">
              Request a withdrawal
            </h2>
            <SimulatedTag label="Testnet" />
          </div>
          <div className="panel-body space-y-4">
            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-border bg-surface px-3 py-2">
                <dt className="text-[11px] text-muted-foreground">Available</dt>
                <dd className="mt-0.5">
                  <Money value={available} className="text-sm font-semibold" />
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-surface px-3 py-2">
                <dt className="text-[11px] text-muted-foreground">Reserved</dt>
                <dd className="mt-0.5">
                  <Money value={balance.data?.reservedUsd ?? 0} className="text-sm font-semibold" />
                </dd>
              </div>
            </dl>

            <Field label="Amount (USD)" htmlFor="wd-amount" hint={`Fee $${fee.toFixed(2)} · expected payout $${net.toFixed(2)} USDT`}>
              <div className="relative">
                <Input id="wd-amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value.replace(/[^\d.]/g, ""))} className="pr-16" />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded border border-border px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground hover:text-foreground"
                  onClick={() => setAmount(String(available))}
                >
                  Max
                </button>
              </div>
            </Field>

            <Field label="Network" htmlFor="wd-network">
              <div id="wd-network" className="rounded-lg border border-border bg-surface px-3 py-2 text-sm">
                {config?.networkLabel ?? "TRON Nile testnet (TRC-20)"}
              </div>
            </Field>

            <Field label="Destination address" htmlFor="wd-destination" hint="TRON addresses start with T and contain 34 characters.">
              <Input id="wd-destination" value={destination} onChange={(event) => setDestination(event.target.value.trim())} placeholder="T…" className="font-mono text-sm" />
            </Field>

            <Field label="Withdrawal PIN" htmlFor="wd-pin">
              <Input id="wd-pin" inputMode="numeric" maxLength={6} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} placeholder="6 digits" />
            </Field>

            <div className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount</span>
                <span className="figure">${amountNumber.toFixed(2)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-muted-foreground">Network fee</span>
                <span className="figure">−${fee.toFixed(2)}</span>
              </div>
              <div className="mt-1 flex justify-between font-medium">
                <span>Expected payout</span>
                <span className="figure">${net.toFixed(2)} USDT</span>
              </div>
            </div>

            <InlineError message={error ?? validation} />
            <Button
              className="w-full"
              disabled={request.isPending || Boolean(validation) || !pin || !destination || !options.data?.pin.isSet}
              onClick={() => request.mutate()}
            >
              {request.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <ArrowUpFromLine className="mr-2 h-4 w-4" aria-hidden />}
              Request withdrawal
            </Button>
            <InlineNote>
              Approval and payout confirmation are separate steps. Funds stay reserved after approval until the payout is confirmed. No extra deposit is
              ever required to unlock a withdrawal.
            </InlineNote>
          </div>
        </section>
      </div>

      <section className="panel" aria-labelledby="wd-history">
        <div className="panel-header">
          <h2 id="wd-history" className="text-sm font-semibold">
            Withdrawal requests
          </h2>
          <span className="text-xs text-muted-foreground">Manual review</span>
        </div>
        {withdrawals.isLoading ? (
          <div className="p-4">
            <LoadingPanel label="Loading withdrawals" />
          </div>
        ) : (withdrawals.data?.withdrawals.length ?? 0) === 0 ? (
          <div className="p-4">
            <EmptyState title="No withdrawals yet" description="Requests appear here with their review and payout status." icon={Info} compact />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[760px]">
              <thead>
                <tr>
                  <th>Requested</th>
                  <th>Destination</th>
                  <th>Amount</th>
                  <th>Fee</th>
                  <th>Payout</th>
                  <th>Status</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.data!.withdrawals.map((withdrawal) => (
                  <tr key={withdrawal.id}>
                    <td className="text-xs text-muted-foreground">{dateTime(withdrawal.requestedAt)}</td>
                    <td className="font-mono text-[11px]">{shortAddress(withdrawal.destination, 8, 6)}</td>
                    <td>
                      <Money value={withdrawal.amountUsd} />
                    </td>
                    <td>
                      <Money value={withdrawal.feeUsd} className="text-muted-foreground" />
                    </td>
                    <td>
                      <Money value={withdrawal.netUsd} />
                    </td>
                    <td>
                      <StatusPill status={withdrawal.status} />
                    </td>
                    <td className="max-w-[220px] text-xs text-muted-foreground">
                      {withdrawal.status === "declined" ? withdrawal.declineReason : withdrawal.payoutTxHash ? `Payout ${shortAddress(withdrawal.payoutTxHash, 8, 6)}` : "—"}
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
