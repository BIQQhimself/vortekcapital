import type { Db } from './db.ts';
import { id } from './db.ts';
import { DEPOSIT_ASSETS } from './money.ts';
import { hashPassword } from './auth.ts';
import { seedPlans } from './plans.ts';
import { ensureAddressPool } from './addresses.ts';
import { applyEntry } from './ledger.ts';

type AssetSeed = {
  symbol: string;
  name: string;
  assetClass: string;
  provider: string;
  providerSymbol?: string;
  availability?: 'available' | 'unavailable' | 'restricted';
  note?: string;
  sort?: number;
};

const CRYPTO: [string, string, string][] = [
  ['BTC', 'Bitcoin', 'bitcoin'],
  ['ETH', 'Ethereum', 'ethereum'],
  ['SOL', 'Solana', 'solana'],
  ['XRP', 'XRP', 'ripple'],
  ['DOGE', 'Dogecoin', 'dogecoin'],
  ['ADA', 'Cardano', 'cardano'],
  ['AVAX', 'Avalanche', 'avalanche-2'],
  ['LINK', 'Chainlink', 'chainlink'],
  ['DOT', 'Polkadot', 'polkadot'],
  ['LTC', 'Litecoin', 'litecoin'],
  ['BCH', 'Bitcoin Cash', 'bitcoin-cash'],
  ['TRX', 'TRON', 'tron'],
  ['TON', 'Toncoin', 'the-open-network'],
  ['POL', 'Polygon', 'polygon-ecosystem-token'],
];

const UNAVAILABLE_NOTE = 'Needs a server-side market data key configured in Market Data. No simulated price is shown.';

const ASSET_SEEDS: AssetSeed[] = [
  ...CRYPTO.map(([symbol, name, providerSymbol], index) => ({
    symbol,
    name,
    assetClass: 'Crypto',
    provider: 'coingecko',
    providerSymbol,
    sort: index + 1,
  })),
  { symbol: 'BTC-R', name: 'Bitcoin (replay)', assetClass: 'Replay test feed', provider: 'replay', availability: 'available', note: 'Simulated replay prices for 5-second expiry tests. Not a market quote.', sort: 40 },
  { symbol: 'ETH-R', name: 'Ethereum (replay)', assetClass: 'Replay test feed', provider: 'replay', availability: 'available', note: 'Simulated replay prices for 5-second expiry tests. Not a market quote.', sort: 41 },
  { symbol: 'SOL-R', name: 'Solana (replay)', assetClass: 'Replay test feed', provider: 'replay', availability: 'available', note: 'Simulated replay prices for 5-second expiry tests. Not a market quote.', sort: 42 },
  { symbol: 'EURUSD-R', name: 'EUR/USD (replay)', assetClass: 'Replay test feed', provider: 'replay', availability: 'available', note: 'Simulated replay prices for 5-second expiry tests. Not a market quote.', sort: 43 },
  ...['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'EURGBP'].map((symbol, index) => ({
    symbol,
    name: `${symbol.slice(0, 3)}/${symbol.slice(3)}`,
    assetClass: 'Forex',
    provider: 'finnhub',
    providerSymbol: symbol,
    availability: 'unavailable' as const,
    note: UNAVAILABLE_NOTE,
    sort: 50 + index,
  })),
  ...['AAPL', 'TSLA', 'NVDA', 'MSFT', 'AMZN', 'META', 'GOOGL', 'NFLX'].map((symbol, index) => ({
    symbol,
    name: symbol,
    assetClass: 'Stocks',
    provider: 'twelvedata',
    providerSymbol: symbol,
    availability: 'unavailable' as const,
    note: UNAVAILABLE_NOTE,
    sort: 70 + index,
  })),
  ...['SPX500', 'NAS100', 'US30', 'GER40', 'UK100'].map((symbol, index) => ({
    symbol,
    name: symbol,
    assetClass: 'Indices',
    provider: 'twelvedata',
    providerSymbol: symbol,
    availability: 'unavailable' as const,
    note: UNAVAILABLE_NOTE,
    sort: 90 + index,
  })),
  ...['XAUUSD', 'XAGUSD', 'WTI', 'BRENT', 'NATGAS', 'COPPER'].map((symbol, index) => ({
    symbol,
    name: symbol,
    assetClass: 'Commodities',
    provider: 'oanda',
    providerSymbol: symbol,
    availability: 'unavailable' as const,
    note: UNAVAILABLE_NOTE,
    sort: 110 + index,
  })),
  {
    symbol: 'VOL10',
    name: 'Synthetic volatility index',
    assetClass: 'Restricted',
    provider: 'oanda',
    availability: 'restricted',
    note: 'Proprietary synthetic index. No licensed feed available, so it is listed as restricted and cannot be traded.',
    sort: 130,
  },
];

function seedProviders(db: Db) {
  const providers = [
    { key: 'coingecko', name: 'CoinGecko', kind: 'crypto_coingecko', enabled: 1, status: 'ok', requiresKey: 0, apiKeyEnv: 'COINGECKO_API_KEY' },
    { key: 'replay', name: 'Vortek replay feed', kind: 'replay', enabled: 1, status: 'replay', requiresKey: 0, apiKeyEnv: null },
    { key: 'finnhub', name: 'Finnhub (forex)', kind: 'http_feed', enabled: 0, status: 'unconfigured', requiresKey: 1, apiKeyEnv: 'FINNHUB_API_KEY' },
    { key: 'twelvedata', name: 'Twelve Data (stocks, indices)', kind: 'http_feed', enabled: 0, status: 'unconfigured', requiresKey: 1, apiKeyEnv: 'TWELVEDATA_API_KEY' },
    { key: 'oanda', name: 'OANDA (commodities)', kind: 'http_feed', enabled: 0, status: 'unconfigured', requiresKey: 1, apiKeyEnv: 'OANDA_API_KEY' },
  ];
  for (const provider of providers) {
    db.run(
      `INSERT INTO providers (key, name, kind, enabled, status, requires_key, api_key_env, config_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, '{}')
       ON CONFLICT(key) DO NOTHING`,
      [provider.key, provider.name, provider.kind, provider.enabled, provider.status, provider.requiresKey, provider.apiKeyEnv],
    );
  }
}

function seedAssets(db: Db) {
  for (const asset of ASSET_SEEDS) {
    db.run(
      `INSERT INTO assets (symbol, name, asset_class, provider, provider_symbol, enabled, availability, note, sort_order)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)
       ON CONFLICT(symbol) DO UPDATE SET name = excluded.name, asset_class = excluded.asset_class,
         provider = excluded.provider, provider_symbol = excluded.provider_symbol, note = excluded.note, sort_order = excluded.sort_order`,
      [asset.symbol, asset.name, asset.assetClass, asset.provider, asset.providerSymbol ?? null, asset.availability ?? 'available', asset.note ?? null, asset.sort ?? 100],
    );
  }
}

function createUser(db: Db, email: string, password: string, fullName: string, role: 'user' | 'admin', balanceCents: number) {
  const existing = db.get<{ id: string }>('SELECT id FROM users WHERE email = ?', [email]);
  if (existing) return existing.id;
  const userId = id('usr');
  const { hash, salt } = hashPassword(password);
  const now = db.now();
  db.run(
    `INSERT INTO users (id, email, password_hash, password_salt, full_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, email, hash, salt, fullName, role, now],
  );
  db.run('INSERT INTO accounts (user_id, available_cents, reserved_cents, updated_at) VALUES (?, 0, 0, ?)', [userId, now]);
  if (balanceCents > 0) {
    applyEntry(db, {
      userId,
      amountCents: balanceCents,
      kind: 'seed_balance',
      refType: 'seed',
      refId: userId,
      reason: 'Initial simulated test balance',
      idempotencyKey: `seed-balance:${userId}`,
    });
  }
  return userId;
}

export function seed(db: Db) {
  seedProviders(db);
  seedAssets(db);
  seedPlans(db);
  for (const asset of DEPOSIT_ASSETS) ensureAddressPool(db, asset, 30);

  if (db.getSetting('staging_initialised', false) !== true) {
    db.setSetting('market_freshness_seconds', 15);
    db.setSetting('simulate_autopay', false);
    db.setSetting('clock_offset_ms', 0);
    db.setSetting(
      'deposit_coins',
      DEPOSIT_ASSETS.map((asset) => ({ asset: asset.asset, network: asset.network, enabled: true, addressPoolSize: 5, minConfirmations: 1 })),
    );
    db.setSetting('staging_initialised', true);
  }

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@vortek.test';
  const adminPassword = process.env.ADMIN_PASSWORD || 'VortekAdmin!2026';
  const testerEmail = process.env.TESTER_EMAIL || 'tester@vortek.test';
  const testerPassword = process.env.TESTER_PASSWORD || 'VortekTester!2026';

  createUser(db, adminEmail, adminPassword, 'Vortek Super Admin', 'admin', 0);
  const testerId = createUser(db, testerEmail, testerPassword, 'Staging Tester', 'user', 250_000);

  if (!db.get('SELECT code FROM vouchers WHERE code = ?', ['VORTEK-TESTER-500'])) {
    db.run(
      `INSERT INTO vouchers (id, code, amount_cents, kind, max_redemptions, expires_at, status, created_at, note)
       VALUES (?, 'VORTEK-TESTER-500', 50000, 'credit', 1, ?, 'active', ?, 'Seeded single-use voucher for usability testing')`,
      [id('vch'), db.now() + 30 * 86_400_000, db.now()],
    );
  }

  if (!db.get('SELECT code FROM invite_codes LIMIT 1')) {
    for (const suffix of ['ALPHA', 'BRAVO', 'CHARLIE']) {
      db.run('INSERT INTO invite_codes (code, note, created_at, expires_at) VALUES (?, ?, ?, ?)', [
        `VORTEK-${suffix}-2026`,
        'Seeded staging invite',
        db.now(),
        db.now() + 90 * 86_400_000,
      ]);
    }
  }

  return { adminEmail, testerEmail, testerId };
}
