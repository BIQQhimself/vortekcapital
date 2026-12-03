import { Router } from 'express';
import { wrap, requireString } from '../lib/http.ts';
import { getDb } from '../lib/db.ts';
import {
  clearSessionCookie,
  createSession,
  rateLimit,
  clearRateLimit,
  recordSecurityCheck,
  requireAuth,
  securityCheckExpiry,
  setSessionCookie,
  verifyPassword,
} from '../lib/auth.ts';
import { authenticate, changePassword, registerUser, toPublicUser } from '../lib/users.ts';
import { ApiError, getAccount } from '../lib/ledger.ts';
import { pinStatus, setPin } from '../lib/withdrawals.ts';
import { unreadNotificationCount } from '../lib/notify.ts';
import { unreadSupportForAdmin } from '../lib/support.ts';
import { refreshCryptoQuotes } from '../lib/market.ts';
import { listNotifications } from '../lib/notify.ts';

const router = Router();

function sessionPayload(db = getDb(), user: any) {
  return {
    user: toPublicUser(db, user),
    pin: pinStatus(db, user.id),
    securityCheckExpiresAt: securityCheckExpiry(db, user.id),
    notificationsUnread: unreadNotificationCount(db, user.id),
    adminUnreadSupport: user.role === 'admin' ? unreadSupportForAdmin(db) : 0,
    staging: true,
  };
}

router.post(
  '/auth/register',
  wrap((req, res) => {
    const db = getDb();
    rateLimit(`register:${req.ip}`, 10, 60 * 60 * 1000);
    const user = registerUser(db, {
      email: requireString(req.body?.email, 'Email', 200),
      password: String(req.body?.password ?? ''),
      fullName: requireString(req.body?.fullName, 'Name', 120),
      phone: req.body?.phone ? String(req.body.phone) : undefined,
      inviteCode: requireString(req.body?.inviteCode, 'Invite code', 64),
    });
    const token = createSession(db, user.id, req);
    setSessionCookie(res, token);
    res.status(201).json(sessionPayload(db, user));
  }),
);

router.post(
  '/auth/login',
  wrap((req, res) => {
    const db = getDb();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const limitKey = `login:${req.ip}:${email}`;
    rateLimit(limitKey, 30, 15 * 60 * 1000);
    const user = authenticate(db, email, String(req.body?.password ?? ''));
    clearRateLimit(limitKey);
    const token = createSession(db, user.id, req);
    setSessionCookie(res, token);
    res.json(sessionPayload(db, user));
  }),
);

router.post(
  '/auth/logout',
  wrap((req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  }),
);

router.get(
  '/auth/me',
  wrap((req, res) => {
    const db = getDb();
    if (!req.user) {
      res.json({ user: null, staging: true });
      return;
    }
    const fresh = db.get('SELECT * FROM users WHERE id = ?', [req.user.id]) as any;
    res.json(sessionPayload(db, fresh));
  }),
);

router.post(
  '/auth/security-check',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    const checkKey = `security-check:${user.id}`;
    rateLimit(checkKey, 12, 10 * 60 * 1000);
    const row = db.get<any>('SELECT * FROM users WHERE id = ?', [user.id])!;
    if (!verifyPassword(String(req.body?.password ?? ''), row.password_hash, row.password_salt)) {
      throw new ApiError(403, 'Password is incorrect', 'bad_password');
    }
    clearRateLimit(checkKey);
    res.json({ expiresAt: recordSecurityCheck(db, user.id) });
  }),
);

router.post(
  '/auth/password',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    changePassword(db, user.id, String(req.body?.currentPassword ?? ''), String(req.body?.newPassword ?? ''));
    res.json({ ok: true });
  }),
);

router.post(
  '/auth/pin',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    rateLimit(`pin-set:${user.id}`, 10, 60 * 60 * 1000);
    const status = setPin(db, user.id, String(req.body?.pin ?? ''), String(req.body?.password ?? ''));
    res.json({ pin: status });
  }),
);

router.get(
  '/dashboard',
  wrap(async (req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    const account = getAccount(db, user.id);
    const positions = db.all<any>(
      `SELECT p.*, pl.name AS plan_name, pl.theme FROM plan_positions p JOIN plans pl ON pl.id = p.plan_id WHERE p.user_id = ? ORDER BY p.opened_at DESC`,
      [user.id],
    );
    const lockedCents = positions.filter((position) => position.status === 'active').reduce((sum, position) => sum + position.principal_cents, 0);
    const pendingDeposits = db.get<any>(
      `SELECT COUNT(*) AS count, COALESCE(SUM(amount_usd_cents), 0) AS total FROM deposits WHERE user_id = ? AND status IN ('pending', 'review')`,
      [user.id],
    )!;
    const openTrades = db.all<any>(`SELECT * FROM trades WHERE user_id = ? AND status IN ('open', 'paused') ORDER BY expires_at`, [user.id]);
    const watchSymbols = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'LINK'];
    await refreshCryptoQuotes(db);
    const { getQuote } = await import('../lib/market.ts');
    const watchlist = watchSymbols.map((symbol) => {
      const quote = getQuote(db, symbol);
      const asset = db.get<any>('SELECT * FROM assets WHERE symbol = ?', [symbol]);
      const stored = db.get<any>('SELECT change_24h_pct FROM quotes WHERE symbol = ? ORDER BY fetched_at DESC LIMIT 1', [symbol]);
      const price = Number(quote?.price ?? 0);
      return {
        symbol,
        name: asset?.name ?? symbol,
        assetClass: asset?.asset_class ?? 'Crypto',
        price,
        changePct: typeof stored?.change_24h_pct === 'number' ? stored.change_24h_pct : null,
        source: quote?.source ?? 'unavailable',
        fetchedAt: quote?.fetchedAt ?? null,
        stale: quote?.stale ?? true,
        simulated: quote?.simulated ?? false,
      };
    });
    const recent = db.all<any>(
      `SELECT * FROM ledger_entries WHERE user_id = ? ORDER BY created_at DESC LIMIT 8`,
      [user.id],
    );
    res.json({
      portfolio: {
        availableUsd: account.available_cents / 100,
        reservedUsd: account.reserved_cents / 100,
        lockedUsd: lockedCents / 100,
        totalUsd: (account.available_cents + account.reserved_cents) / 100,
        pendingDepositsUsd: pendingDeposits.total / 100,
        pendingDepositsCount: pendingDeposits.count,
        openTrades: openTrades.length,
        activePlans: positions.filter((position) => position.status === 'active').length,
      },
      watchlist,
      openTrades: openTrades.map((trade) => ({
        id: trade.id,
        symbol: trade.symbol,
        direction: trade.direction,
        stakeUsd: trade.stake_cents / 100,
        entryPrice: Number(trade.entry_price),
        expiresAt: trade.expires_at,
        status: trade.status,
      })),
      positions: positions.slice(0, 4).map((position) => ({
        id: position.id,
        planName: position.plan_name,
        theme: position.theme,
        principalUsd: position.principal_cents / 100,
        creditedGainsUsd: position.credited_gains_cents / 100,
        status: position.status,
        maturesAt: position.matures_at,
      })),
      activity: recent.map((entry) => ({
        id: entry.id,
        kind: entry.kind,
        amountUsd: entry.amount_cents / 100,
        reason: entry.reason,
        createdAt: entry.created_at,
      })),
      notificationsUnread: unreadNotificationCount(db, user.id),
      marketHealth: db.get<any>('SELECT status, last_checked_at, last_error FROM providers WHERE key = ?', ['coingecko']),
    });
  }),
);

router.get(
  '/notifications',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    res.json({ notifications: listNotifications(db, user.id), unread: unreadNotificationCount(db, user.id) });
  }),
);

router.post(
  '/notifications/read-all',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    db.run('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL', [db.now(), user.id]);
    res.json({ ok: true });
  }),
);

router.post(
  '/notifications/:id/read',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    db.run('UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?', [db.now(), req.params.id, user.id]);
    res.json({ ok: true });
  }),
);

router.get(
  '/transactions',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    const items: any[] = [];
    const labelFor = (kind: string) =>
      ({
        deposit_credit: 'Deposit credited',
        withdrawal_reserve: 'Withdrawal requested',
        withdrawal_release: 'Withdrawal declined — funds released',
        withdrawal_payout: 'Withdrawal paid',
        trade_stake: 'Trade stake',
        trade_payout: 'Trade payout',
        trade_void_refund: 'Trade voided — stake returned',
        plan_principal_lock: 'Plan opened',
        plan_principal_release: 'Plan matured — principal released',
        plan_gain: 'Plan daily gain',
        plan_loss: 'Plan daily loss',
        voucher_credit: 'Voucher redeemed',
        admin_adjustment: 'Balance adjustment',
        seed_balance: 'Starting test balance',
      })[kind] ?? kind;

    for (const entry of db.all<any>('SELECT * FROM ledger_entries WHERE user_id = ? ORDER BY created_at DESC LIMIT 200', [user.id])) {
      items.push({
        id: entry.id,
        type: 'ledger',
        kind: entry.kind,
        title: labelFor(entry.kind),
        detail: entry.reason,
        amountUsd: entry.amount_cents / 100,
        createdAt: entry.created_at,
        refType: entry.ref_type,
        refId: entry.ref_id,
        status: 'settled',
      });
    }
    for (const deposit of db.all<any>('SELECT * FROM deposits WHERE user_id = ? ORDER BY created_at DESC LIMIT 50', [user.id])) {
      items.push({
        id: `dep-${deposit.id}`,
        type: 'deposit',
        kind: 'deposit',
        title: `Deposit ${deposit.amount_crypto ?? ''} ${deposit.asset}`.trim(),
        detail: deposit.status === 'review' ? deposit.review_reason : deposit.address,
        amountUsd: (deposit.amount_usd_cents ?? 0) / 100,
        createdAt: deposit.created_at,
        status: deposit.status,
        refType: 'deposit',
        refId: deposit.id,
        txHash: deposit.tx_hash,
        quote: deposit.quote_price
          ? { price: Number(deposit.quote_price), source: deposit.quote_source, fetchedAt: deposit.quote_fetched_at }
          : null,
      });
    }
    for (const withdrawal of db.all<any>('SELECT * FROM withdrawals WHERE user_id = ? ORDER BY requested_at DESC LIMIT 50', [user.id])) {
      items.push({
        id: `wd-${withdrawal.id}`,
        type: 'withdrawal',
        kind: 'withdrawal',
        title: `Withdrawal ${withdrawal.asset}`,
        detail: `${withdrawal.destination} · fee $${(withdrawal.fee_cents / 100).toFixed(2)}`,
        amountUsd: -withdrawal.amount_usd_cents / 100,
        createdAt: withdrawal.requested_at,
        status: withdrawal.status,
        refType: 'withdrawal',
        refId: withdrawal.id,
        txHash: withdrawal.payout_tx_hash,
      });
    }
    for (const trade of db.all<any>('SELECT * FROM trades WHERE user_id = ? ORDER BY entry_at DESC LIMIT 50', [user.id])) {
      items.push({
        id: `trd-${trade.id}`,
        type: 'trade',
        kind: 'trade',
        title: `${trade.symbol} ${trade.direction.toUpperCase()}`,
        detail: `Entry ${Number(trade.entry_price).toLocaleString(undefined, { maximumFractionDigits: 6 })}${trade.exit_price ? ` → exit ${Number(trade.exit_price).toLocaleString(undefined, { maximumFractionDigits: 6 })}` : ''}`,
        amountUsd: trade.status === 'won' ? (trade.stake_cents + Math.round((trade.stake_cents * trade.payout_bps) / 10000)) / 100 - trade.stake_cents / 100 : -trade.stake_cents / 100,
        createdAt: trade.entry_at,
        status: trade.status,
        refType: 'trade',
        refId: trade.id,
      });
    }
    items.sort((a, b) => b.createdAt - a.createdAt);
    res.json({ items: items.slice(0, 150) });
  }),
);

export default router;
