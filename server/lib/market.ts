import { createHash } from 'node:crypto';
import { id, type Db, type Row } from './db.ts';

export type Quote = {
  symbol: string;
  price: string;
  source: string;
  fetchedAt: number;
  simulated: boolean;
  stale: boolean;
  reason?: string;
};

type AssetRow = Row & {
  symbol: string;
  provider: string;
  provider_symbol: string | null;
  enabled: number;
  availability: string;
};

const CACHE_TTL_MS = 20_000;
let inFlight: Promise<void> | null = null;
let lastRefreshAt = 0;
let lastRefreshError: string | null = null;

const COINGECKO_BASE = 'https://api.coingecko.com/api/v3';

async function fetchCoinGecko(db: Db, ids: string[]) {
  const url = `${COINGECKO_BASE}/simple/price?ids=${encodeURIComponent(ids.join(','))}&vs_currencies=usd&include_last_updated_at=true&include_24hr_change=true`;
  const headers: Record<string, string> = { accept: 'application/json' };
  const key = process.env.COINGECKO_API_KEY;
  if (key) headers['x-cg-demo-api-key'] = key;

  const response = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`CoinGecko responded ${response.status}`);
  const payload = (await response.json()) as Record<string, { usd?: number; usd_24h_change?: number; last_updated_at?: number }>;

  const now = db.now();
  for (const [coinId, value] of Object.entries(payload)) {
    if (typeof value.usd !== 'number') continue;
    const asset = db.get<AssetRow>('SELECT * FROM assets WHERE provider = ? AND provider_symbol = ?', ['coingecko', coinId]);
    if (!asset) continue;
    db.run(
      `INSERT INTO quotes (id, symbol, price_usd, source, is_simulated, change_24h_pct, fetched_at, expires_at)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?)`,
      [
        id('q'),
        asset.symbol,
        value.usd.toFixed(8),
        'CoinGecko',
        typeof value.usd_24h_change === 'number' ? value.usd_24h_change : null,
        now,
        now + 60_000,
      ],
    );
  }
  db.run(
    `UPDATE providers SET status = 'ok', last_checked_at = ?, last_error = NULL WHERE key = 'coingecko'`,
    [now],
  );
}

export async function refreshCryptoQuotes(db: Db): Promise<void> {
  if (!providerState(db, 'coingecko').enabled) return;
  if (Date.now() - lastRefreshAt < 12_000) return;
  const assets = db.all<AssetRow>(
    `SELECT * FROM assets WHERE provider = 'coingecko' AND enabled = 1 AND availability = 'available' AND provider_symbol IS NOT NULL`,
  );
  if (!assets.length) return;
  const ids = [...new Set(assets.map((asset) => asset.provider_symbol!))];
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      await fetchCoinGecko(db, ids);
      lastRefreshAt = Date.now();
      lastRefreshError = null;
    } catch (error) {
      lastRefreshError = error instanceof Error ? error.message : String(error);
      db.run(`UPDATE providers SET status = 'degraded', last_checked_at = ?, last_error = ? WHERE key = 'coingecko'`, [
        db.now(),
        lastRefreshError,
      ]);
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

function latestStoredQuote(db: Db, symbol: string): Row | undefined {
  return db.get<Row>('SELECT * FROM quotes WHERE symbol = ? ORDER BY fetched_at DESC LIMIT 1', [symbol]);
}

/** Deterministic replay walk. Clearly simulated and reproducible at any timestamp for settlement. */
export function replayPrice(symbol: string, timestampMs: number, base = 100): number {
  const bucket = Math.floor(timestampMs / 1000);
  const digest = createHash('sha256').update(`${symbol}:${bucket}`).digest();
  const a = digest.readUInt32BE(0) / 0xffffffff;
  const b = digest.readUInt32BE(4) / 0xffffffff;
  const drift = Math.sin(bucket / 90) * 0.0006;
  return base * (1 + drift + (a - 0.5) * 0.004 + (b - 0.5) * 0.001);
}

export const REPLAY_BASE: Record<string, number> = { 'BTC-R': 96000, 'ETH-R': 3400, 'SOL-R': 190, 'EURUSD-R': 1.085 };

export function providerState(db: Db, providerKey: string): { enabled: boolean; status: string; reason?: string } {
  const provider = db.get<Row>('SELECT * FROM providers WHERE key = ?', [providerKey]);
  if (!provider) return { enabled: false, status: 'missing', reason: 'Provider not configured' };
  if (!provider.enabled) return { enabled: false, status: provider.status, reason: 'Provider disabled by Super Admin' };
  if (provider.requires_key && provider.api_key_env && !process.env[provider.api_key_env]) {
    return { enabled: false, status: 'unconfigured', reason: `Missing server key (${provider.api_key_env})` };
  }
  return { enabled: true, status: provider.status };
}

export function getQuote(db: Db, symbol: string, freshnessMs?: number): Quote | null {
  const asset = db.get<AssetRow>('SELECT * FROM assets WHERE symbol = ?', [symbol]);
  if (!asset) return null;
  const threshold = freshnessMs ?? Number(db.getSetting('market_freshness_seconds', 15)) * 1000;
  const now = db.now();

  if (asset.provider === 'replay') {
    return {
      symbol,
      price: replayPrice(symbol, now, REPLAY_BASE[symbol] ?? 100).toFixed(8),
      source: 'Vortek replay feed (simulated)',
      fetchedAt: now,
      simulated: true,
      stale: false,
    };
  }

  if (asset.provider === 'coingecko') {
    const state = providerState(db, 'coingecko');
    if (!state.enabled) {
      return { symbol, price: '0', source: 'CoinGecko', fetchedAt: 0, simulated: false, stale: true, reason: state.reason ?? 'CoinGecko is disabled' };
    }
    const stored = latestStoredQuote(db, symbol);
    if (!stored) return { symbol, price: '0', source: 'CoinGecko', fetchedAt: 0, simulated: false, stale: true, reason: 'No quote yet' };
    const stale = now - stored.fetched_at > threshold;
    return {
      symbol,
      price: stored.price_usd,
      source: 'CoinGecko',
      fetchedAt: stored.fetched_at,
      simulated: false,
      stale,
      reason: stale ? `Last quote is ${Math.round((now - stored.fetched_at) / 1000)}s old` : undefined,
    };
  }

  const state = providerState(db, asset.provider);
  if (!state.enabled) {
    return { symbol, price: '0', source: asset.provider, fetchedAt: 0, simulated: false, stale: true, reason: state.reason };
  }
  const stored = latestStoredQuote(db, symbol);
  if (!stored) return { symbol, price: '0', source: asset.provider, fetchedAt: 0, simulated: false, stale: true, reason: 'No live quote' };
  const stale = now - stored.fetched_at > threshold;
  return {
    symbol,
    price: stored.price_usd,
    source: stored.source,
    fetchedAt: stored.fetched_at,
    simulated: Boolean(stored.is_simulated),
    stale,
    reason: stale ? 'Feed is stale' : undefined,
  };
}

/** Persists a quote for deposit USD locking. Returns null when no trustworthy quote exists. */
export function lockQuote(db: Db, symbol: string): { id: string; price: string; source: string; fetchedAt: number; simulated: boolean } | null {
  const quote = getQuote(db, symbol, 60_000);
  if (!quote || quote.stale || Number(quote.price) <= 0) return null;
  const quoteId = id('quote');
  db.run(
    `INSERT INTO quotes (id, symbol, price_usd, source, is_simulated, fetched_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [quoteId, symbol, quote.price, quote.source, quote.simulated ? 1 : 0, quote.fetchedAt, quote.fetchedAt + 120_000],
  );
  return { id: quoteId, price: quote.price, source: quote.source, fetchedAt: quote.fetchedAt, simulated: quote.simulated };
}

export function marketHealth(db: Db) {
  const providers = db.all<Row>('SELECT * FROM providers ORDER BY name');
  return providers.map((provider) => {
    const state = providerState(db, provider.key);
    return {
      key: provider.key,
      name: provider.name,
      kind: provider.kind,
      enabled: Boolean(provider.enabled),
      status: state.status,
      reason: state.reason ?? provider.last_error ?? null,
      lastCheckedAt: provider.last_checked_at,
      requiresKey: Boolean(provider.requires_key),
      keyPresent: provider.api_key_env ? Boolean(process.env[provider.api_key_env]) : null,
      lastError: provider.key === 'coingecko' ? lastRefreshError : null,
    };
  });
}

/** Real 1-day OHLC series for crypto charts, cached in memory for two minutes. */
const candleCache = new Map<string, { at: number; candles: { t: number; o: number; h: number; l: number; c: number }[] }>();

export async function getCandles(db: Db, symbol: string): Promise<{ candles: { t: number; o: number; h: number; l: number; c: number }[]; source: string; simulated: boolean }> {
  const asset = db.get<AssetRow>('SELECT * FROM assets WHERE symbol = ?', [symbol]);
  if (!asset) return { candles: [], source: 'unknown', simulated: false };
  const cached = candleCache.get(symbol);
  if (cached && db.now() - cached.at < 120_000) return { candles: cached.candles, source: asset.provider === 'replay' ? 'replay' : 'CoinGecko', simulated: asset.provider === 'replay' };

  if (asset.provider === 'coingecko' && asset.provider_symbol) {
    try {
      const url = `${COINGECKO_BASE}/coins/${asset.provider_symbol}/market_chart?vs_currency=usd&days=1`;
      const headers: Record<string, string> = { accept: 'application/json' };
      if (process.env.COINGECKO_API_KEY) headers['x-cg-demo-api-key'] = process.env.COINGECKO_API_KEY;
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
      if (response.ok) {
        const payload = (await response.json()) as { prices: [number, number][] };
        const buckets = new Map<number, number[]>();
        for (const [ts, price] of payload.prices) {
          const key = Math.floor(ts / 300_000) * 300_000;
          buckets.set(key, [...(buckets.get(key) ?? []), price]);
        }
        const candles = [...buckets.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([t, prices]) => ({
            t,
            o: prices[0],
            h: Math.max(...prices),
            l: Math.min(...prices),
            c: prices[prices.length - 1],
          }));
        if (candles.length > 4) {
          candleCache.set(symbol, { at: db.now(), candles });
          return { candles, source: 'CoinGecko', simulated: false };
        }
      }
    } catch {
      /* fall through to indicative series */
    }
  }

  const quote = getQuote(db, symbol);
  const anchor = Number(quote?.price ?? 0) || (REPLAY_BASE[symbol] ?? 100);
  const now = db.now();
  const candles = Array.from({ length: 72 }, (_, index) => {
    const t = now - (71 - index) * 300_000;
    const price = replayPrice(symbol, t, anchor);
    const wiggle = price * 0.0012;
    return { t, o: price - wiggle, h: price + wiggle, l: price - wiggle * 1.4, c: price };
  });
  return { candles, source: 'Vortek indicative series (simulated)', simulated: true };
}
