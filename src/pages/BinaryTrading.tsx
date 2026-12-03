import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowDown, ArrowUp, Clock, Loader2, Maximize2, Minimize2, TimerReset } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import type { Asset, Candle, Trade } from "@/lib/types";
import { AssetPicker } from "@/components/market/AssetPicker";
import { PriceChart } from "@/components/market/PriceChart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Freshness, Money, SimulatedTag, StatusPill } from "@/components/common/Primitives";
import { EmptyState, InlineError, InlineNote, LoadingPanel } from "@/components/common/States";
import { countdown, dateTime, price as formatPrice, timeAgo, usd } from "@/lib/format";
import { cn } from "@/lib/utils";

type MarketResponse = { assets: Asset[]; durations: number[]; payoutBps: number };
type QuotesResponse = { quotes: { symbol: string; price: number | null; source: string | null; fetchedAt: number | null; stale: boolean; simulated: boolean; reason: string | null }[] };

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

const durationLabel = (seconds: number) => (seconds < 60 ? `${seconds}s` : `${seconds / 60}m`);

export default function BinaryTrading() {
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const [symbol, setSymbol] = useState(params.get("symbol") || "BTC");
  const [duration, setDuration] = useState(60);
  const [stake, setStake] = useState("25");
  const [error, setError] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [ticketActionsVisible, setTicketActionsVisible] = useState(false);
  const ticketActionsRef = useRef<HTMLDivElement>(null);
  const now = useNow();

  useEffect(() => {
    const next = params.get("symbol");
    if (next) setSymbol(next);
  }, [params]);

  const market = useQuery({ queryKey: ["market"], queryFn: () => api.get<MarketResponse>("/api/market/assets"), refetchInterval: 20_000 });
  const quotes = useQuery({
    queryKey: ["quotes", symbol],
    queryFn: () => api.get<QuotesResponse>(`/api/market/quotes?symbols=${encodeURIComponent(symbol)}`),
    refetchInterval: 2000,
  });
  const candles = useQuery({
    queryKey: ["candles", symbol],
    queryFn: () => api.get<{ candles: Candle[]; source: string; simulated: boolean }>(`/api/market/candles?symbol=${encodeURIComponent(symbol)}`),
    refetchInterval: 90_000,
  });
  const balance = useQuery({ queryKey: ["balance"], queryFn: () => api.get<{ availableUsd: number }>("/api/balance"), refetchInterval: 20_000 });
  const trades = useQuery({
    queryKey: ["trades"],
    queryFn: () => api.get<{ trades: Trade[] }>("/api/trades"),
    refetchInterval: 1500,
  });

  const asset = market.data?.assets.find((entry) => entry.symbol === symbol);
  const quote = quotes.data?.quotes[0];
  const livePrice = quote?.price ?? asset?.price ?? null;
  const isReplay = asset?.provider === "replay";
  const durations = market.data?.durations ?? [5, 15, 30, 60, 120, 300, 600];
  const payoutBps = market.data?.payoutBps ?? 8500;

  const stakeNumber = Number(stake) || 0;
  const payout = stakeNumber + (stakeNumber * payoutBps) / 10_000;
  const canTrade = Boolean(asset?.tradable) && Boolean(livePrice) && !quote?.stale;

  useEffect(() => {
    if (asset && duration < asset.minExpirySeconds) setDuration(60);
  }, [asset, duration]);

  useEffect(() => {
    if (!fullscreen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  const place = useMutation({
    mutationFn: (direction: "up" | "down") =>
      api.post<{ trade: Trade }>("/api/trades", { symbol, direction, stakeUsd: stakeNumber, durationSeconds: duration }),
    onSuccess: (result) => {
      toast.success(`${result.trade.symbol} ${result.trade.direction.toUpperCase()} placed`, {
        description: `Stake ${usd(result.trade.stakeUsd)} · settles at ${new Date(result.trade.expiresAt).toLocaleTimeString()}`,
      });
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["trades"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (caught) => setError(errorMessage(caught)),
  });

  const openTrades = useMemo(() => (trades.data?.trades ?? []).filter((trade) => ["open", "paused"].includes(trade.status)), [trades.data]);
  const history = useMemo(() => (trades.data?.trades ?? []).filter((trade) => !["open", "paused"].includes(trade.status)).slice(0, 20), [trades.data]);

  const feedReason = !asset
    ? "Asset unavailable"
    : asset.availability !== "available"
      ? asset.reason ?? "Unavailable"
      : !asset.enabled
        ? "Disabled by the Super Admin"
        : quote?.stale
          ? "Price feed is stale. New trades are paused until a fresh quote arrives."
          : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Chart-first workspace</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">Binary trading</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AssetPicker assets={market.data?.assets ?? []} value={symbol} onChange={setSymbol} />
          <span className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] text-muted-foreground">Payout {(payoutBps / 100).toFixed(0)}% profit</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.85fr)]">
        <section
          className={cn(
            "panel order-1 overflow-hidden lg:order-1",
            fullscreen && "fixed inset-0 z-50 m-0 flex flex-col overflow-y-auto rounded-none border-0 bg-background sm:p-4",
          )}
          aria-labelledby="chart-heading"
          role={fullscreen ? "dialog" : undefined}
          aria-modal={fullscreen ? true : undefined}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div className="flex items-baseline gap-3">
              <h2 id="chart-heading" className="text-base font-semibold">
                {asset?.name ?? symbol}
              </h2>
              <span className="text-[11px] text-muted-foreground">{asset?.assetClass ?? ""}</span>
            </div>
            <div className="flex items-center gap-2">
              {quote?.simulated || asset?.simulated ? <SimulatedTag label="Replay" /> : null}
              <span className="figure text-lg font-semibold">{livePrice ? `$${formatPrice(livePrice)}` : "—"}</span>
              <button
                type="button"
                onClick={() => setFullscreen((value) => !value)}
                className="tap-target inline-flex items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground"
                aria-label={fullscreen ? "Exit fullscreen chart" : "Open fullscreen chart"}
                aria-pressed={fullscreen}
              >
                {fullscreen ? <Minimize2 className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}
              </button>
            </div>
          </div>
          <div className="px-2 pt-3 sm:px-4">
            {candles.isLoading ? (
              <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> Loading chart
              </div>
            ) : (
              <PriceChart
                candles={candles.data?.candles ?? []}
                livePrice={livePrice}
                simulated={candles.data?.simulated}
                label={asset?.name ?? symbol}
                height={fullscreen ? Math.max(320, Math.min(620, typeof window !== "undefined" ? window.innerHeight * 0.62 : 420)) : typeof window !== "undefined" && window.innerWidth < 640 ? 230 : 300}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5">
            <Freshness source={quote?.source ?? asset?.source} fetchedAt={quote?.fetchedAt ?? asset?.fetchedAt} stale={quote?.stale ?? asset?.stale} simulated={quote?.simulated ?? asset?.simulated} />
            <span className="text-[11px] text-muted-foreground">{quote?.fetchedAt ? `quote ${timeAgo(quote.fetchedAt)}` : ""}</span>
          </div>
          {feedReason ? (
            <div className="flex items-start gap-2 border-t border-warning/25 bg-warning/5 px-4 py-2.5 text-xs text-warning">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              <p>{feedReason} New trades are blocked until the feed is healthy.</p>
            </div>
          ) : null}
        </section>

        <section className="panel order-2 lg:order-2" aria-labelledby="ticket-heading">
          <div className="panel-header">
            <h2 id="ticket-heading" className="text-sm font-semibold">
              Trade ticket
            </h2>
            <span className="figure text-sm font-semibold lg:hidden">{livePrice ? `$${formatPrice(livePrice)}` : "—"}</span>
            {isReplay ? <SimulatedTag label="5s enabled" /> : <span className="text-[10px] text-muted-foreground">60s minimum</span>}
          </div>
          <div className="panel-body space-y-4">
            <Field label="Stake (USD)" htmlFor="stake" hint={`Available ${usd(balance.data?.availableUsd ?? 0)}`}>
              <Input id="stake" inputMode="decimal" value={stake} onChange={(event) => setStake(event.target.value.replace(/[^\d.]/g, ""))} />
            </Field>
            <div className="flex flex-wrap gap-1.5">
              {[10, 25, 50, 100].map((value) => (
                <button
                  key={value}
                  onClick={() => setStake(String(value))}
                  className={cn("rounded-md border px-2.5 py-1 text-xs", Number(stake) === value ? "border-primary/50 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground")}
                >
                  ${value}
                </button>
              ))}
            </div>

            <div>
              <p className="field-label">Expiry</p>
              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Expiry duration">
                {durations.map((seconds) => {
                  const disabled = seconds < (asset?.minExpirySeconds ?? 60);
                  return (
                    <button
                      key={seconds}
                      disabled={disabled}
                      onClick={() => setDuration(seconds)}
                      aria-pressed={duration === seconds}
                      data-testid={`expiry-${seconds}`}
                      title={disabled ? "5-second expiries run only on the replay test feed" : undefined}
                      className={cn(
                        "rounded-md border py-1.5 text-xs",
                        duration === seconds ? "border-primary/50 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground",
                        disabled && "cursor-not-allowed opacity-40",
                      )}
                    >
                      {durationLabel(seconds)}
                    </button>
                  );
                })}
              </div>
              {!isReplay ? <p className="mt-1.5 text-[10px] text-muted-foreground">5-second expiries are only available on the labelled replay feed.</p> : null}
            </div>

            <div className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">You stake</span>
                <span className="figure font-medium">{usd(stakeNumber)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-muted-foreground">Potential payout</span>
                <span className="figure">{usd(payout)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-muted-foreground">Profit if correct</span>
                <span className="figure text-up">{usd(payout - stakeNumber)}</span>
              </div>
              <div className="mt-1 flex justify-between border-t border-border pt-1 text-xs">
                <span className="text-muted-foreground">You could lose</span>
                <span className="figure text-down">{usd(stakeNumber)}</span>
              </div>
            </div>

            <div ref={ticketActionsRef} className="grid grid-cols-2 gap-2">
              <Button
                className="h-12 bg-success text-success-foreground hover:bg-success/90"
                disabled={!canTrade || place.isPending || stakeNumber <= 0}
                onClick={() => place.mutate("up")}
                data-testid="trade-up"
              >
                <ArrowUp className="mr-1.5 h-4 w-4" aria-hidden /> Up
              </Button>
              <Button
                className="h-12 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={!canTrade || place.isPending || stakeNumber <= 0}
                onClick={() => place.mutate("down")}
                data-testid="trade-down"
              >
                <ArrowDown className="mr-1.5 h-4 w-4" aria-hidden /> Down
              </Button>
            </div>

            <InlineError message={error} />
            {!canTrade ? <InlineNote>This asset cannot accept new trades right now. Choose another asset or wait for a fresh quote.</InlineNote> : null}
            <InlineNote>
              Settlement uses the server’s verified price at expiry. If that price cannot be verified, the trade is voided and the stake is returned
              once.
            </InlineNote>
          </div>
        </section>

        <section className="panel order-3 lg:col-span-2" aria-labelledby="open-heading">
          <div className="panel-header">
            <h2 id="open-heading" className="text-sm font-semibold">
              Open trades
            </h2>
            <span className="text-xs text-muted-foreground">{openTrades.length} running</span>
          </div>
          {openTrades.length === 0 ? (
            <div className="p-4">
              <EmptyState title="No open trades" description="Choose a direction and expiry to place a test trade." icon={TimerReset} compact />
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {openTrades.map((trade) => (
                <div key={trade.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="text-sm font-medium">
                      {trade.symbol}{" "}
                      <span className={trade.direction === "up" ? "text-up" : "text-down"}>
                        {trade.direction === "up" ? "▲ Up" : "▼ Down"}
                      </span>
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Entry ${formatPrice(trade.entryPrice)} · stake {usd(trade.stakeUsd)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs">
                      <Clock className="h-3 w-3" aria-hidden />
                      <span className="figure">{trade.status === "paused" ? "paused" : countdown(trade.expiresAt, now)}</span>
                    </span>
                    <StatusPill status={trade.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="panel" aria-labelledby="history-heading">
        <div className="panel-header">
          <h2 id="history-heading" className="text-sm font-semibold">
            Trade history
          </h2>
          <span className="text-xs text-muted-foreground">Latest {history.length}</span>
        </div>
        {history.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No settled trades yet" description="Settled trades appear here with entry and exit prices." compact />
          </div>
        ) : (
          <>
          <div className="hidden overflow-x-auto md:block">
            <table className="data-table min-w-[760px]">
              <thead>
                <tr>
                  <th>Placed</th>
                  <th>Asset</th>
                  <th>Direction</th>
                  <th>Stake</th>
                  <th>Entry</th>
                  <th>Exit</th>
                  <th>Result</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {history.map((trade) => (
                  <tr key={trade.id}>
                    <td className="text-xs text-muted-foreground">{dateTime(trade.entryAt)}</td>
                    <td className="font-medium">{trade.symbol}</td>
                    <td className={trade.direction === "up" ? "text-up" : "text-down"}>{trade.direction.toUpperCase()}</td>
                    <td>
                      <Money value={trade.stakeUsd} />
                    </td>
                    <td className="figure text-xs">${formatPrice(trade.entryPrice)}</td>
                    <td className="figure text-xs">{trade.exitPrice ? `$${formatPrice(trade.exitPrice)}` : "—"}</td>
                    <td>
                      <span className={cn("figure text-xs", trade.status === "won" ? "text-up" : trade.status === "lost" ? "text-down" : "text-muted-foreground")}>
                        {trade.status === "won" ? `+${usd(trade.profitUsd)}` : trade.status === "lost" ? `−${usd(trade.stakeUsd)}` : "stake returned"}
                      </span>
                    </td>
                    <td>
                      <StatusPill status={trade.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="divide-y divide-border/70 md:hidden">
            {history.map((trade) => (
              <div key={trade.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">
                    {trade.symbol} <span className={cn("text-[11px] font-semibold", trade.direction === "up" ? "text-up" : "text-down")}>{trade.direction.toUpperCase()}</span>
                  </span>
                  <StatusPill status={trade.status} />
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    Stake <Money value={trade.stakeUsd} /> · entry ${formatPrice(trade.entryPrice)} · exit {trade.exitPrice ? `$${formatPrice(trade.exitPrice)}` : "—"}
                  </span>
                  <span className={cn("figure", trade.status === "won" ? "text-up" : trade.status === "lost" ? "text-down" : "text-muted-foreground")}>
                    {trade.status === "won" ? `+${usd(trade.profitUsd)}` : trade.status === "lost" ? `−${usd(trade.stakeUsd)}` : "returned"}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{dateTime(trade.entryAt)}</p>
              </div>
            ))}
          </div>
          </>
        )}
      </section>

      {!fullscreen && !ticketActionsVisible ? (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 border-t border-border bg-card/95 px-3 py-2 backdrop-blur lg:hidden">
          <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>Stake <span className="figure text-foreground">{usd(stakeNumber)}</span></span>
            <span>{asset?.symbol} · {durationLabel(duration)} expiry</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button className="h-10 bg-success text-success-foreground hover:bg-success/90" disabled={!canTrade || place.isPending || stakeNumber <= 0} onClick={() => place.mutate("up")} data-testid="quick-trade-up">
              <ArrowUp className="mr-1.5 h-4 w-4" aria-hidden /> Up
            </Button>
            <Button className="h-10 bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={!canTrade || place.isPending || stakeNumber <= 0} onClick={() => place.mutate("down")} data-testid="quick-trade-down">
              <ArrowDown className="mr-1.5 h-4 w-4" aria-hidden /> Down
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
