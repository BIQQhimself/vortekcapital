import { id, type Db, type Row } from './db.ts';
import { ApiError, applyEntry, getAccount, logActivity } from './ledger.ts';
import { getQuote, providerState, replayPrice, REPLAY_BASE } from './market.ts';
import { notify } from './notify.ts';

export const PAYOUT_BPS = 8500;
export const ALLOWED_DURATIONS = [5, 15, 30, 60, 120, 300, 600];
const VOID_AFTER_MS = 60_000;
const MAX_STAKE_CENTS = 50_000;
const MIN_STAKE_CENTS = 100;

export function payoutFor(stakeCents: number) {
  return stakeCents + Math.round((stakeCents * PAYOUT_BPS) / 10_000);
}

export function placeTrade(
  db: Db,
  userId: string,
  input: { symbol: string; direction: 'up' | 'down'; stakeCents: number; durationSeconds: number; idempotencyKey?: string },
) {
  const stake = Math.round(Number(input.stakeCents));
  if (!Number.isFinite(stake) || stake < MIN_STAKE_CENTS) throw new ApiError(400, `Minimum stake is $${MIN_STAKE_CENTS / 100}`);
  if (stake > MAX_STAKE_CENTS) throw new ApiError(400, `Maximum stake is $${MAX_STAKE_CENTS / 100}`);
  if (!['up', 'down'].includes(input.direction)) throw new ApiError(400, 'Choose Up or Down');
  if (!ALLOWED_DURATIONS.includes(input.durationSeconds)) throw new ApiError(400, 'Unsupported expiry duration');

  const asset = db.get<Row>('SELECT * FROM assets WHERE symbol = ?', [input.symbol]);
  if (!asset) throw new ApiError(404, 'Unknown asset');
  if (!asset.enabled || asset.availability !== 'available') {
    throw new ApiError(409, `${asset.name} is currently unavailable for trading`, 'asset_unavailable');
  }
  if (input.durationSeconds < 60 && asset.provider !== 'replay') {
    throw new ApiError(400, 'Expiries under 60 seconds are only available on replay demo assets', 'duration_unavailable');
  }
  const state = providerState(db, asset.provider);
  if (!state.enabled) throw new ApiError(409, `Market data is unavailable: ${state.reason}`, 'feed_unavailable');

  const quote = getQuote(db, input.symbol);
  if (!quote || quote.stale || Number(quote.price) <= 0) {
    throw new ApiError(409, `No live price for ${asset.name}. ${quote?.reason ?? 'Feed unavailable.'}`, 'feed_unavailable');
  }
  const account = getAccount(db, userId);
  if (account.available_cents < stake) throw new ApiError(409, 'Insufficient available balance', 'insufficient_funds');

  const tradeId = id('trd');
  const idempotencyKey = input.idempotencyKey?.trim() || `trade-place:${tradeId}`;
  return db.tx(() => {
    const existing = db.get<Row>('SELECT * FROM trades WHERE idempotency_key = ?', [idempotencyKey]);
    if (existing) return existing;
    const now = db.now();
    applyEntry(db, {
      userId,
      amountCents: -stake,
      kind: 'trade_stake',
      refType: 'trade',
      refId: tradeId,
      reason: `${input.direction.toUpperCase()} ${input.symbol} ${input.durationSeconds}s`,
      idempotencyKey: `trade-stake:${tradeId}`,
    });
    db.run(
      `INSERT INTO trades (id, user_id, symbol, direction, stake_cents, payout_bps, entry_price, entry_at, expires_at, status, feed, idempotency_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
      [
        tradeId,
        userId,
        input.symbol,
        input.direction,
        stake,
        PAYOUT_BPS,
        quote.price,
        now,
        now + input.durationSeconds * 1000,
        quote.source,
        idempotencyKey,
      ],
    );
    logActivity(db, {
      actorId: userId,
      actorRole: 'user',
      action: 'trade.open',
      targetType: 'trade',
      targetId: tradeId,
      after: { symbol: input.symbol, direction: input.direction, stake, duration: input.durationSeconds, entryPrice: quote.price },
    });
    return db.get<Row>('SELECT * FROM trades WHERE id = ?', [tradeId])!;
  });
}

function priceAtExpiry(db: Db, trade: Row): { price: number; note: string } | null {
  const asset = db.get<Row>('SELECT * FROM assets WHERE symbol = ?', [trade.symbol]);
  if (!asset) return null;
  if (asset.provider === 'replay') {
    return { price: replayPrice(trade.symbol, trade.expires_at, REPLAY_BASE[trade.symbol] ?? 100), note: 'Replay price at expiry (simulated)' };
  }
  const stored = db.get<Row>(
    `SELECT * FROM quotes WHERE symbol = ? AND fetched_at >= ? AND fetched_at <= ? ORDER BY fetched_at ASC LIMIT 1`,
    [trade.symbol, trade.expires_at - 250, trade.expires_at + 30_000],
  );
  if (!stored) return null;
  return { price: Number(stored.price_usd), note: `${stored.source} quote observed ${new Date(stored.fetched_at).toISOString()}` };
}

/** Settles every trade whose expiry has passed. Safe to call repeatedly. */
export function settleDueTrades(db: Db): number {
  const now = db.now();
  const due = db.all<Row>(`SELECT * FROM trades WHERE status IN ('open', 'paused') AND expires_at <= ? ORDER BY expires_at`, [now]);
  let settled = 0;
  for (const trade of due) {
    const outcome = priceAtExpiry(db, trade);
    if (!outcome) {
      const waited = now - trade.expires_at;
      if (waited > VOID_AFTER_MS) {
        db.tx(() => {
          const fresh = db.get<Row>('SELECT * FROM trades WHERE id = ?', [trade.id])!;
          if (fresh.status === 'won' || fresh.status === 'lost' || fresh.status === 'void') return;
          applyEntry(db, {
            userId: fresh.user_id,
            amountCents: fresh.stake_cents,
            kind: 'trade_void_refund',
            refType: 'trade',
            refId: fresh.id,
            reason: 'Price at expiry could not be verified; stake returned',
            idempotencyKey: `trade-settle:${fresh.id}`,
          });
          db.run(`UPDATE trades SET status = 'void', exit_price = NULL, settled_at = ?, settlement_note = ? WHERE id = ?`, [
            db.now(),
            'Voided: no verifiable price at expiry. Stake returned once.',
            fresh.id,
          ]);
          notify(db, {
            userId: fresh.user_id,
            kind: 'trade_void',
            title: 'Trade voided',
            body: `We could not verify the price at expiry for ${fresh.symbol}. Your $${(fresh.stake_cents / 100).toFixed(2)} stake was returned.`,
            link: '/binary-trading',
            dedupeKey: `trade-void:${fresh.id}`,
          });
        });
        settled += 1;
      } else if (trade.status === 'open') {
        db.run(`UPDATE trades SET status = 'paused', settlement_note = ? WHERE id = ? AND status = 'open'`, [
          'Settlement paused: waiting for a verifiable price at expiry.',
          trade.id,
        ]);
      }
      continue;
    }

    db.tx(() => {
      const fresh = db.get<Row>('SELECT * FROM trades WHERE id = ?', [trade.id])!;
      if (fresh.status === 'won' || fresh.status === 'lost' || fresh.status === 'void') return;
      const entry = Number(fresh.entry_price);
      const exit = outcome.price;
      const unchanged = Math.abs(exit - entry) < Math.max(entry * 1e-9, 1e-12);
      const won = !unchanged && (fresh.direction === 'up' ? exit > entry : exit < entry);

      if (unchanged) {
        applyEntry(db, {
          userId: fresh.user_id,
          amountCents: fresh.stake_cents,
          kind: 'trade_void_refund',
          refType: 'trade',
          refId: fresh.id,
          reason: 'Price unchanged at expiry; stake returned',
          idempotencyKey: `trade-settle:${fresh.id}`,
        });
        db.run(`UPDATE trades SET status = 'void', exit_price = ?, exit_at = ?, settled_at = ?, settlement_note = ? WHERE id = ?`, [
          exit.toFixed(8),
          fresh.expires_at,
          db.now(),
          'Price unchanged at expiry. Stake returned once.',
          fresh.id,
        ]);
        return;
      }

      if (won) {
        applyEntry(db, {
          userId: fresh.user_id,
          amountCents: payoutFor(fresh.stake_cents),
          kind: 'trade_payout',
          refType: 'trade',
          refId: fresh.id,
          reason: `Won ${fresh.direction} ${fresh.symbol}`,
          idempotencyKey: `trade-settle:${fresh.id}`,
        });
      }
      db.run(`UPDATE trades SET status = ?, exit_price = ?, exit_at = ?, settled_at = ?, settlement_note = ? WHERE id = ?`, [
        won ? 'won' : 'lost',
        exit.toFixed(8),
        fresh.expires_at,
        db.now(),
        outcome.note,
        fresh.id,
      ]);
      notify(db, {
        userId: fresh.user_id,
        kind: won ? 'trade_won' : 'trade_lost',
        title: won ? 'Trade won' : 'Trade closed',
        body: won
          ? `${fresh.symbol} ${fresh.direction.toUpperCase()} paid $${(payoutFor(fresh.stake_cents) / 100).toFixed(2)} demo funds.`
          : `${fresh.symbol} ${fresh.direction.toUpperCase()} expired out of the money. You lost $${(fresh.stake_cents / 100).toFixed(2)}.`,
        link: '/binary-trading',
        dedupeKey: `trade-settled:${fresh.id}`,
      });
    });
    settled += 1;
  }
  return settled;
}

export function serializeTrade(row: Row) {
  return {
    id: row.id,
    symbol: row.symbol,
    direction: row.direction,
    stakeUsd: row.stake_cents / 100,
    payoutUsd: payoutFor(row.stake_cents) / 100,
    profitUsd: (payoutFor(row.stake_cents) - row.stake_cents) / 100,
    entryPrice: Number(row.entry_price),
    exitPrice: row.exit_price == null ? null : Number(row.exit_price),
    entryAt: row.entry_at,
    expiresAt: row.expires_at,
    status: row.status,
    statusLabel: { open: 'Open', paused: 'Settlement paused', won: 'Won', lost: 'Lost', void: 'Voided' }[row.status as string] ?? row.status,
    note: row.settlement_note,
    feed: row.feed,
    settledAt: row.settled_at,
  };
}

export function userTrades(db: Db, userId: string) {
  return db.all<Row>('SELECT * FROM trades WHERE user_id = ? ORDER BY entry_at DESC LIMIT 200', [userId]).map(serializeTrade);
}
