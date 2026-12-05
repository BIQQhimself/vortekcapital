import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, KeyRound, Loader2, Mail, Send, ShieldAlert, Ticket } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { ProviderHealth, Thread, ThreadDetail, Voucher } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, SimulatedTag, StatusPill } from "@/components/common/Primitives";
import { EmptyState, ErrorState, InlineError, InlineNote, LoadingPanel } from "@/components/common/States";
import { handleAdminError, useAdminSecurity } from "@/components/admin/shared";
import { dateOnly, dateTime, timeAgo, usd } from "@/lib/format";
import { cn } from "@/lib/utils";

function useRefresh(keys: string[]) {
  const queryClient = useQueryClient();
  return () => keys.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
}

export function VouchersSection() {
  const security = useAdminSecurity();
  const refresh = useRefresh(["admin-vouchers", "admin-overview"]);
  const [form, setForm] = useState({ amountUsd: "100", code: "", expiresInDays: "14", note: "" });
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const vouchers = useQuery({ queryKey: ["admin-vouchers"], queryFn: () => api.get<{ vouchers: Voucher[] }>("/api/admin/vouchers") });

  const create = useMutation({
    mutationFn: () =>
      api.post("/api/admin/vouchers", {
        amountUsd: Number(form.amountUsd),
        code: form.code.trim() || undefined,
        expiresInDays: Number(form.expiresInDays),
        note: form.note.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Voucher created");
      setForm({ amountUsd: "100", code: "", expiresInDays: "14", note: "" });
      setError(null);
      refresh();
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const voidVoucher = useMutation({
    mutationFn: (voucher: Voucher) => api.post(`/api/admin/vouchers/${voucher.id}/void`, {}),
    onSuccess: () => {
      toast.success("Voucher voided");
      refresh();
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-semibold">Vouchers</h2>
        <p className="text-xs text-muted-foreground">Expiring, single-use demo credit codes. Redemption is atomic and recorded against the member.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <section className="panel min-w-0">
          <div className="panel-header">
            <h3 className="text-sm font-semibold">Create a voucher</h3>
            <SimulatedTag label="Demo credit" />
          </div>
          <div className="panel-body space-y-3">
            <Field label="Amount (USD)" htmlFor="voucher-amount">
              <Input id="voucher-amount" inputMode="decimal" value={form.amountUsd} onChange={(event) => setForm({ ...form, amountUsd: event.target.value.replace(/[^\d.]/g, "") })} />
            </Field>
            <Field label="Custom code (optional)" htmlFor="voucher-code" hint="Letters, numbers and dashes. Generated when blank.">
              <Input id="voucher-code" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} className="font-mono uppercase" />
            </Field>
            <Field label="Expires in (days)" htmlFor="voucher-days">
              <Input id="voucher-days" inputMode="numeric" value={form.expiresInDays} onChange={(event) => setForm({ ...form, expiresInDays: event.target.value.replace(/\D/g, "") })} />
            </Field>
            <Field label="Note (optional)" htmlFor="voucher-note">
              <Input id="voucher-note" value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Who is this for?" />
            </Field>
            <InlineError message={error} />
            <Button className="w-full" disabled={create.isPending || Number(form.amountUsd) <= 0} onClick={() => create.mutate()}>
              {create.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Ticket className="mr-2 h-4 w-4" aria-hidden />} Create voucher
            </Button>
            <InlineNote>Each voucher can be redeemed once. A member cannot redeem the same voucher twice even if the request is retried.</InlineNote>
          </div>
        </section>

        <section className="panel min-w-0">
          <div className="panel-header">
            <h3 className="text-sm font-semibold">Issued vouchers</h3>
            <span className="text-xs text-muted-foreground">{vouchers.data?.vouchers.length ?? 0}</span>
          </div>
          {vouchers.isLoading ? (
            <div className="p-4">
              <LoadingPanel label="Loading vouchers" />
            </div>
          ) : vouchers.isError ? (
            <div className="p-4">
              <ErrorState message="Vouchers could not load." onRetry={() => vouchers.refetch()} />
            </div>
          ) : (vouchers.data?.vouchers.length ?? 0) === 0 ? (
            <div className="p-4">
              <EmptyState title="No vouchers yet" description="Create one to try redemption." icon={Ticket} compact />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table min-w-[620px]">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Expires</th>
                    <th>Redeemed</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {vouchers.data!.vouchers.map((voucher) => (
                    <tr key={voucher.id}>
                      <td className="font-mono text-xs">{voucher.code}</td>
                      <td>{usd(voucher.amountUsd)}</td>
                      <td>
                        <StatusPill status={voucher.status === "active" ? "approved" : voucher.status === "expired" ? "expired" : "rejected"} label={voucher.status} />
                      </td>
                      <td className="text-xs text-muted-foreground">{dateOnly(voucher.expiresAt)}</td>
                      <td>
                        <button className="flex items-center gap-1 text-xs text-primary" onClick={() => setExpanded(expanded === voucher.id ? null : voucher.id)}>
                          {voucher.redeemedCount}/{voucher.maxRedemptions}
                          <ChevronDown className={cn("h-3 w-3", expanded === voucher.id && "rotate-180")} aria-hidden />
                        </button>
                        {expanded === voucher.id ? (
                          <ul className="mt-1 space-y-0.5 text-[10px] text-muted-foreground">
                            {voucher.redemptions.length === 0 ? <li>No redemptions</li> : null}
                            {voucher.redemptions.map((redemption) => (
                              <li key={redemption.email}>
                                {redemption.email} · {dateTime(redemption.redeemed_at)}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </td>
                      <td>
                        {voucher.status === "active" && voucher.redeemedCount === 0 ? (
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-destructive" onClick={() => voidVoucher.mutate(voucher)}>
                            Void
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function SupportInboxSection() {
  const security = useAdminSecurity();
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [onlyUnread, setOnlyUnread] = useState(false);

  const threads = useQuery({ queryKey: ["admin-support"], queryFn: () => api.get<{ threads: Thread[] }>("/api/admin/support/threads"), refetchInterval: 10_000 });
  const thread = useQuery({
    queryKey: ["admin-thread", activeId],
    queryFn: () => api.get<{ thread: ThreadDetail }>(`/api/admin/support/threads/${activeId}`),
    enabled: Boolean(activeId),
    refetchInterval: 8_000,
  });

  const send = useMutation({
    mutationFn: () => api.post(`/api/admin/support/threads/${activeId}/messages`, { body: reply }),
    onSuccess: () => {
      setReply("");
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["admin-thread", activeId] });
      queryClient.invalidateQueries({ queryKey: ["admin-support"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const close = useMutation({
    mutationFn: () => api.post(`/api/admin/support/threads/${activeId}/status`, { status: "closed" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-thread", activeId] });
      queryClient.invalidateQueries({ queryKey: ["admin-support"] });
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const list = (threads.data?.threads ?? []).filter((entry) => (onlyUnread ? entry.unreadAdmin > 0 : true));
  const detail = thread.data?.thread;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Support inbox</h2>
          <p className="text-xs text-muted-foreground">Shared view of every conversation, with unread state and status.</p>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={onlyUnread} onChange={(event) => setOnlyUnread(event.target.checked)} className="h-3.5 w-3.5 accent-[hsl(var(--primary))]" />
          Unread only
        </label>
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <section className="panel">
          <div className="panel-header">
            <h3 className="text-sm font-semibold">Conversations</h3>
            <span className="text-xs text-muted-foreground">{list.length}</span>
          </div>
          {threads.isLoading ? (
            <div className="p-4">
              <LoadingPanel label="Loading inbox" rows={4} />
            </div>
          ) : list.length === 0 ? (
            <div className="p-4">
              <EmptyState title="Inbox is clear" description="New conversations appear here." compact />
            </div>
          ) : (
            <ul className="max-h-[520px] divide-y divide-border/70 overflow-y-auto">
              {list.map((entry) => (
                <li key={entry.id}>
                  <button onClick={() => setActiveId(entry.id)} className={cn("flex w-full items-start justify-between gap-2 px-4 py-3 text-left hover:bg-muted/30", activeId === entry.id && "bg-primary/[0.06]")}>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium">{entry.subject}</span>
                        {entry.unreadAdmin ? <span className="rounded-full bg-warning px-1.5 text-[9px] font-semibold text-warning-foreground">{entry.unreadAdmin}</span> : null}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {entry.userName} · {entry.topic} · {timeAgo(entry.lastMessageAt)}
                      </span>
                    </span>
                    <StatusPill status={entry.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          {!activeId ? (
            <div className="p-4">
              <EmptyState title="Select a conversation" description="Messages, status and reply box appear here." />
            </div>
          ) : thread.isLoading || !detail ? (
            <div className="p-4">
              <LoadingPanel label="Loading conversation" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                <div>
                  <h3 className="text-sm font-semibold">{detail.subject}</h3>
                  <p className="text-[11px] text-muted-foreground">
                    {detail.topic} · {detail.status} · started {dateTime(detail.createdAt)}
                  </p>
                </div>
                {detail.status !== "closed" ? (
                  <Button size="sm" variant="ghost" onClick={() => close.mutate()}>
                    Close conversation
                  </Button>
                ) : null}
              </div>
              <div className="max-h-[420px] space-y-3 overflow-y-auto p-4">
                {detail.messages.map((message) => (
                  <div key={message.id} className={cn("flex", message.senderRole === "admin" ? "justify-end" : "justify-start")}>
                    <div className={cn("max-w-[85%] rounded-xl px-3 py-2 text-sm", message.senderRole === "admin" ? "bg-primary/15" : "border border-border bg-surface")}>
                      <p className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">{message.senderRole === "admin" ? "Super Admin" : "Member"}</p>
                      <p className="whitespace-pre-wrap leading-relaxed">{message.body}</p>
                      <p className="mt-1 text-[10px] text-muted-foreground">{timeAgo(message.createdAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-border p-3">
                <div className="flex gap-2">
                  <Textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={2} placeholder="Reply to the member" aria-label="Reply to member" />
                  <Button disabled={!reply.trim() || send.isPending} onClick={() => send.mutate()}>
                    {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
                    <span className="sr-only">Send reply</span>
                  </Button>
                </div>
                <InlineError message={error} />
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <ShieldAlert className="h-3 w-3" aria-hidden /> Never ask for a PIN, password or recovery code in chat.
                </p>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}


function DepositCoinsPanel() {
  const security = useAdminSecurity();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState<{ asset: string; network: string } | null>(null);
  const [addresses, setAddresses] = useState("");
  const [error, setError] = useState<string | null>(null);

  const pools = useQuery({
    queryKey: ["admin-deposit-pools"],
    queryFn: () => api.get<{ coins: { asset: string; network: string; enabled: boolean; addressPoolSize: number; minConfirmations: number; total: number; available: number }[] }>("/api/admin/settings/deposit-pools"),
  });

  const coins = pools.data?.coins ?? [];

  const save = useMutation({
    mutationFn: () =>
      api.put("/api/admin/settings/deposit-coins", {
        coins: coins.map((coin) => ({ ...coin, enabled: draft[`${coin.asset}:${coin.network}`] ?? coin.enabled })),
      }),
    onSuccess: () => {
      toast.success("Deposit coins saved");
      setDraft({});
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["admin-deposit-pools"] });
      queryClient.invalidateQueries({ queryKey: ["deposit-options"] });
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  const add = useMutation({
    mutationFn: () => api.post("/api/admin/settings/deposit-pools/addresses", { asset: adding?.asset, network: adding?.network, addresses }),
    onSuccess: (result: { added: number }) => {
      toast.success(`${result.added} deposit address${result.added === 1 ? "" : "es"} added`);
      setAdding(null);
      setAddresses("");
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["admin-deposit-pools"] });
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  return (
    <section className="panel">
      <div className="panel-header">
        <h3 className="text-sm font-semibold">Deposit coins and deposit address pools</h3>
        <span className="text-xs text-muted-foreground">Up to three coins</span>
      </div>
      {pools.isLoading ? (
        <div className="p-4">
          <LoadingPanel label="Loading deposit pools" />
        </div>
      ) : pools.isError ? (
        <div className="p-4">
          <ErrorState message="Deposit pools could not load." onRetry={() => pools.refetch()} />
        </div>
      ) : (
        <div className="divide-y divide-border/70">
          {coins.map((coin) => {
            const key = `${coin.asset}:${coin.network}`;
            const enabled = draft[key] ?? coin.enabled;
            return (
              <div key={key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-sm font-medium">
                    {coin.asset} <span className="text-xs font-normal text-muted-foreground">on {coin.network}</span>
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {coin.available} of {coin.total} deposit addresses available · {coin.minConfirmations} confirmation
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(event) => setDraft({ ...draft, [key]: event.target.checked })}
                      className="h-4 w-4 accent-[hsl(var(--primary))]"
                      aria-label={`Enable deposits for ${coin.asset}`}
                    />
                    Enabled
                  </label>
                  <Button size="sm" variant="outline" onClick={() => setAdding({ asset: coin.asset, network: coin.network })}>
                    Add addresses
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
        <Button size="sm" disabled={save.isPending || !Object.keys(draft).length} onClick={() => save.mutate()}>
          {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null} Save coin settings
        </Button>
        <p className="text-[11px] text-muted-foreground">Existing deposit requests keep their original address and instructions.</p>
      </div>
      <div className="px-4 pb-3">
        <InlineError message={error} />
      </div>

      <Dialog open={Boolean(adding)} onOpenChange={(open) => !open && setAdding(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Add deposit addresses</DialogTitle>
            <DialogDescription>
              One {adding?.asset} address per line. Addresses are validated before they enter the pool and are never reused.
            </DialogDescription>
          </DialogHeader>
          <Textarea rows={5} value={addresses} onChange={(event) => setAddresses(event.target.value)} placeholder="One address per line" aria-label="Deposit addresses" className="font-mono text-xs" />
          <InlineError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAdding(null)}>
              Cancel
            </Button>
            <Button disabled={add.isPending || !addresses.trim()} onClick={() => add.mutate()}>
              {add.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null} Add to pool
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

export function MarketSection() {
  const security = useAdminSecurity();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ providers: Record<string, boolean>; assets: Record<string, { availability: string; provider: string; providerSymbol: string; enabled: boolean }>; freshnessSeconds: number } | null>(null);

  const settings = useQuery({
    queryKey: ["admin-settings"],
    queryFn: () =>
      api.get<{
        providers: ProviderHealth[];
        assets: { symbol: string; name: string; asset_class: string; provider: string; provider_symbol: string | null; availability: string; enabled: number }[];
        freshnessSeconds: number;
        clockOffsetMs: number;
      }>("/api/admin/settings"),
  });

  const model = useMemo(() => {
    if (!settings.data) return null;
    const providers = Object.fromEntries(settings.data.providers.map((provider) => [provider.key, provider.enabled]));
    const assets = Object.fromEntries(
      settings.data.assets.map((asset) => [
        asset.symbol,
        { availability: asset.availability, provider: asset.provider, providerSymbol: asset.provider_symbol ?? "", enabled: Boolean(asset.enabled) },
      ]),
    );
    return { providers, assets, freshnessSeconds: settings.data.freshnessSeconds };
  }, [settings.data]);

  const current = draft ?? model;

  const save = useMutation({
    mutationFn: () =>
      api.put("/api/admin/settings/market", {
        providers: Object.entries(current?.providers ?? {}).map(([key, enabled]) => ({ key, enabled })),
        assets: Object.entries(current?.assets ?? {}).map(([symbol, value]) => ({ symbol, ...value })),
        freshnessSeconds: current?.freshnessSeconds,
      }),
    onSuccess: () => {
      toast.success("Market settings saved");
      setError(null);
      setDraft(null);
      queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
      queryClient.invalidateQueries({ queryKey: ["market"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (caught) => setError(handleAdminError(caught, security.markRequired)),
  });

  if (settings.isLoading || !current) return <LoadingPanel label="Loading market settings" rows={5} />;
  if (settings.isError) return <ErrorState message="Market settings could not load." onRetry={() => settings.refetch()} />;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-semibold">Market data</h2>
        <p className="text-xs text-muted-foreground">
          Server-side keys only. Crypto quotes come from CoinGecko’s free API and are cached and batched. Non-crypto feeds stay unavailable until a key is
          configured and healthy.
        </p>
      </div>

      <InlineNote>
        CoinGecko’s free cached quotes cannot verify a 5-second expiry, so 5-second trades are enabled only on the labelled replay feed. Replay prices are
        reproducible for settlement checks.
      </InlineNote>

      <DepositCoinsPanel />

      <section className="panel">
        <div className="panel-header">
          <h3 className="text-sm font-semibold">Providers</h3>
          <span className="text-xs text-muted-foreground">Keys are read from server env vars</span>
        </div>
        <div className="divide-y divide-border/70">
          {settings.data!.providers.map((provider) => (
            <div key={provider.key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="flex items-center gap-2 text-sm font-medium">
                  {provider.name}
                  <span className="text-[10px] uppercase text-muted-foreground">{provider.kind}</span>
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {provider.status} · {provider.reason ?? provider.lastError ?? "healthy"}
                  {provider.requiresKey ? ` · key ${provider.keyPresent ? "present" : "missing"}` : ""}
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={current.providers[provider.key]}
                  onChange={(event) => setDraft({ ...current, providers: { ...current.providers, [provider.key]: event.target.checked } })}
                  className="h-4 w-4 accent-[hsl(var(--primary))]"
                  aria-label={`Enable ${provider.name}`}
                />
                Enabled
              </label>
            </div>
          ))}
        </div>
        <div className="border-t border-border px-4 py-3">
          <Field label="Maximum quote age before new trades are blocked (seconds)" htmlFor="freshness">
            <Input
              id="freshness"
              inputMode="numeric"
              value={String(current.freshnessSeconds)}
              onChange={(event) => setDraft({ ...current, freshnessSeconds: Number(event.target.value.replace(/\D/g, "")) || 15 })}
              className="h-10 max-w-[140px]"
            />
          </Field>
        </div>
      </section>

      <section className="panel overflow-hidden">
        <div className="panel-header">
          <h3 className="text-sm font-semibold">Symbol mapping</h3>
          <span className="text-xs text-muted-foreground">{settings.data!.assets.length} symbols</span>
        </div>
        <div className="max-h-[460px] overflow-auto">
          <table className="data-table min-w-[820px]">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Class</th>
                <th>Provider</th>
                <th>Provider symbol</th>
                <th>Availability</th>
                <th>Enabled</th>
              </tr>
            </thead>
            <tbody>
              {settings.data!.assets.map((asset) => {
                const value = current.assets[asset.symbol];
                return (
                  <tr key={asset.symbol}>
                    <td className="font-medium">{asset.symbol}</td>
                    <td className="text-xs text-muted-foreground">{asset.asset_class}</td>
                    <td>
                      <select
                        value={value.provider}
                        onChange={(event) => setDraft({ ...current, assets: { ...current.assets, [asset.symbol]: { ...value, provider: event.target.value } } })}
                        className="h-8 rounded border border-input bg-background px-1.5 text-xs"
                        aria-label={`Provider for ${asset.symbol}`}
                      >
                        {settings.data!.providers.map((provider) => (
                          <option key={provider.key} value={provider.key}>
                            {provider.key}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <Input
                        value={value.providerSymbol}
                        onChange={(event) => setDraft({ ...current, assets: { ...current.assets, [asset.symbol]: { ...value, providerSymbol: event.target.value } } })}
                        className="h-8 w-32 text-xs"
                        aria-label={`Provider symbol for ${asset.symbol}`}
                      />
                    </td>
                    <td>
                      <select
                        value={value.availability}
                        onChange={(event) => setDraft({ ...current, assets: { ...current.assets, [asset.symbol]: { ...value, availability: event.target.value } } })}
                        className="h-8 rounded border border-input bg-background px-1.5 text-xs"
                        aria-label={`Availability for ${asset.symbol}`}
                      >
                        <option value="available">available</option>
                        <option value="unavailable">unavailable</option>
                        <option value="restricted">restricted</option>
                      </select>
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={value.enabled}
                        onChange={(event) => setDraft({ ...current, assets: { ...current.assets, [asset.symbol]: { ...value, enabled: event.target.checked } } })}
                        className="h-4 w-4 accent-[hsl(var(--primary))]"
                        aria-label={`Enable ${asset.symbol}`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <InlineError message={error} />
      <div className="flex gap-2">
        <Button disabled={save.isPending || !draft} onClick={() => save.mutate()}>
          {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null} Save market settings
        </Button>
        <Button variant="ghost" disabled={!draft} onClick={() => setDraft(null)}>
          Discard
        </Button>
      </div>
    </div>
  );
}

export function OutboxSection() {
  const outbox = useQuery({ queryKey: ["admin-outbox"], queryFn: () => api.get<{ emails: { id: string; to: string; subject: string; body: string; kind: string; status: string; createdAt: number }[] }>("/api/admin/outbox") });
  const [expanded, setExpanded] = useState<string | null>(null);

  if (outbox.isLoading) return <LoadingPanel label="Loading outbox" />;
  if (outbox.isError) return <ErrorState message="Outbox could not load." onRetry={() => outbox.refetch()} />;

  const emails = outbox.data?.emails ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-semibold">Email outbox</h2>
        <p className="text-xs text-muted-foreground">
          Only successful deposits, confirmed withdrawals and opened plans generate email. Messages are captured here and never sent externally. Retries
          do not create duplicates.
        </p>
      </div>
      {emails.length === 0 ? (
        <EmptyState title="No captured emails yet" description="Approve a demo deposit or confirm a payout to see one." icon={Mail} />
      ) : (
        <div className="panel divide-y divide-border/70">
          {emails.map((email) => (
            <div key={email.id}>
              <button className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/30" onClick={() => setExpanded(expanded === email.id ? null : email.id)}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{email.subject}</p>
                  <p className="text-[11px] text-muted-foreground">
                    to {email.to} · {email.kind} · {timeAgo(email.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status="settled" label="Captured" />
                  <ChevronDown className={cn("h-4 w-4 text-muted-foreground", expanded === email.id && "rotate-180")} aria-hidden />
                </div>
              </button>
              {expanded === email.id ? <pre className="whitespace-pre-wrap border-t border-border bg-surface px-4 py-3 text-xs leading-relaxed text-muted-foreground">{email.body}</pre> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type AuditEntry = {
  id: string;
  action: string;
  actor_email?: string | null;
  actor_id?: string | null;
  target_type?: string | null;
  target_id?: string | null;
  reason?: string | null;
  before_json?: string | null;
  after_json?: string | null;
  created_at: number;
};

export function AuditSection() {
  const [query, setQuery] = useState("");
  const activity = useQuery({ queryKey: ["admin-activity"], queryFn: () => api.get<{ activity: AuditEntry[] }>("/api/admin/activity"), refetchInterval: 20_000 });

  if (activity.isLoading) return <LoadingPanel label="Loading audit log" />;
  if (activity.isError) return <ErrorState message="Audit log could not load." onRetry={() => activity.refetch()} />;

  const rows = (activity.data?.activity ?? []).filter((entry) => `${entry.action} ${entry.actor_email} ${entry.reason}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Audit log</h2>
          <p className="text-xs text-muted-foreground">Every sensitive action with actor, reason, target and timestamp.</p>
        </div>
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter actions" className="h-10 w-full sm:w-64" aria-label="Filter audit log" />
      </div>
      <div className="panel overflow-x-auto">
        <table className="data-table min-w-[820px]">
          <thead>
            <tr>
              <th>When</th>
              <th>Action</th>
              <th>Actor</th>
              <th>Target</th>
              <th>Reason</th>
              <th>Before → after</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((entry) => (
              <tr key={entry.id}>
                <td className="whitespace-nowrap text-xs text-muted-foreground">{dateTime(entry.created_at)}</td>
                <td className="text-xs font-medium">{entry.action}</td>
                <td className="text-xs">{entry.actor_email ?? entry.actor_id ?? "system"}</td>
                <td className="text-[11px] text-muted-foreground">
                  {entry.target_type ?? "—"} {entry.target_id ? `· ${String(entry.target_id).slice(0, 10)}` : ""}
                </td>
                <td className="max-w-[240px] text-[11px] text-muted-foreground">{entry.reason ?? "—"}</td>
                <td className="max-w-[240px] truncate text-[10px] text-muted-foreground">{entry.before_json || entry.after_json ? `${entry.before_json ?? "—"} → ${entry.after_json ?? "—"}` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? <p className="px-4 py-6 text-sm text-muted-foreground">No entries match.</p> : null}
      </div>
    </div>
  );
}
