import { Router } from 'express';
import { wrap } from '../lib/http.ts';
import { getDb } from '../lib/db.ts';
import { requireAuth } from '../lib/auth.ts';
import { ApiError } from '../lib/ledger.ts';
import { getCandles, getQuote, marketHealth, providerState, refreshCryptoQuotes } from '../lib/market.ts';
import { ALLOWED_DURATIONS, PAYOUT_BPS, placeTrade, serializeTrade, settleDueTrades, userTrades } from '../lib/trading.ts';
import { listPlans, openPosition, runPlanEngine, serializePosition, userPositions } from '../lib/plans.ts';

const router = Router();

router.get(
  '/market/assets',
  wrap(async (req, res) => {
    const db = getDb();
    requireAuth(req);
    await refreshCryptoQuotes(db);
    const assets = db.all<any>('SELECT * FROM assets ORDER BY sort_order');
    res.json({
      assets: assets.map((asset) => {
        const state = providerState(db, asset.provider);
        const quote = getQuote(db, asset.symbol);
        const available = Boolean(asset.enabled) && asset.availability === 'available' && state.enabled && !(quote?.stale ?? true);
        return {
          symbol: asset.symbol,
          name: asset.name,
          assetClass: asset.asset_class,
          provider: asset.provider,
          availability: asset.availability,
          enabled: Boolean(asset.enabled),
          tradable: available,
          note: asset.note,
          price: quote && Number(quote.price) > 0 ? Number(quote.price) : null,
          source: quote?.source ?? null,
          fetchedAt: quote?.fetchedAt ?? null,
          stale: quote?.stale ?? true,
          simulated: quote?.simulated ?? false,
          reason: available ? null : (asset.note ?? state.reason ?? quote?.reason ?? 'Unavailable'),
          minExpirySeconds: asset.provider === 'replay' ? 5 : 60,
        };
      }),
      durations: ALLOWED_DURATIONS,
      payoutBps: PAYOUT_BPS,
      providerHealth: marketHealth(db),
    });
  }),
);

router.get(
  '/market/quotes',
  wrap(async (req, res) => {
    const db = getDb();
    // Public market data only: cached CoinGecko quotes with source and timestamp.
    const symbols = String(req.query.symbols ?? '')
      .split(',')
      .map((symbol) => symbol.trim())
      .filter(Boolean)
      .slice(0, 40);
    await refreshCryptoQuotes(db);
    res.json({
      quotes: symbols.map((symbol) => {
        const quote = getQuote(db, symbol);
        return {
          symbol,
          price: quote && Number(quote.price) > 0 ? Number(quote.price) : null,
          source: quote?.source ?? null,
          fetchedAt: quote?.fetchedAt ?? null,
          stale: quote?.stale ?? true,
          simulated: quote?.simulated ?? false,
          reason: quote?.reason ?? null,
        };
      }),
    });
  }),
);

router.get(
  '/market/candles',
  wrap(async (req, res) => {
    const db = getDb();
    requireAuth(req);
    const symbol = String(req.query.symbol ?? 'BTC');
    const result = await getCandles(db, symbol);
    res.json(result);
  }),
);

router.get(
  '/market/health',
  wrap((req, res) => {
    const db = getDb();
    requireAuth(req);
    res.json({ providers: marketHealth(db) });
  }),
);

router.post(
  '/trades',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    const trade = placeTrade(db, user.id, {
      symbol: String(req.body?.symbol ?? ''),
      direction: req.body?.direction === 'down' ? 'down' : 'up',
      stakeCents: Number(req.body?.stakeUsd) * 100,
      durationSeconds: Number(req.body?.durationSeconds),
      idempotencyKey: req.body?.idempotencyKey ? String(req.body.idempotencyKey) : undefined,
    });
    res.status(201).json({ trade: serializeTrade(trade) });
  }),
);

router.get(
  '/trades',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    settleDueTrades(db);
    res.json({ trades: userTrades(db, user.id) });
  }),
);

router.get(
  '/trades/:id',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    settleDueTrades(db);
    const trade = db.get<any>('SELECT * FROM trades WHERE id = ? AND user_id = ?', [req.params.id, user.id]);
    if (!trade) throw new ApiError(404, 'Trade not found');
    res.json({ trade: serializeTrade(trade) });
  }),
);

router.get(
  '/plans',
  wrap((req, res) => {
    const db = getDb();
    requireAuth(req);
    res.json({ plans: listPlans(db) });
  }),
);

router.post(
  '/plans/:id/open',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    const position = openPosition(
      db,
      user.id,
      Number(req.params.id),
      Math.round(Number(req.body?.amountUsd) * 100),
      req.body?.idempotencyKey ? String(req.body.idempotencyKey) : undefined,
    );
    res.status(201).json({ position: serializePosition(db, position) });
  }),
);

router.get(
  '/positions',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    runPlanEngine(db);
    res.json({ positions: userPositions(db, user.id) });
  }),
);

export default router;
