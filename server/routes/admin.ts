import { Router } from 'express';
import { wrap, requireString } from '../lib/http.ts';
import { getDb } from '../lib/db.ts';
import { requireAdmin, requireFreshSecurityCheck, recordSecurityCheck, verifyPassword } from '../lib/auth.ts';
import { ApiError } from '../lib/ledger.ts';
import { adjustDepositUsd, approveDeposit, coinConfig, rejectDeposit, recheckDepositQuote, saveCoinConfig, serializeDeposit } from '../lib/deposits.ts';
import { approveWithdrawal, confirmWithdrawalPayout, declineWithdrawal, serializeWithdrawal } from '../lib/withdrawals.ts';
import { adminAdjustBalance, createInvite, listInvites, searchUsers, setPinResetRequired, userDetail } from '../lib/users.ts';
import { createVoucher, listVouchers, voidVoucher } from '../lib/vouchers.ts';
import { getThread, listAllThreads, replyToThread, setThreadStatus, unreadSupportForAdmin } from '../lib/support.ts';
import { marketHealth, refreshCryptoQuotes } from '../lib/market.ts';
import { runPlanEngine } from '../lib/plans.ts';
import { settleDueTrades } from '../lib/trading.ts';
import { expireStaleDeposits } from '../lib/deposits.ts';
import { ingestChainEvent } from '../lib/deposits.ts';
import { addAddresses } from '../lib/addresses.ts';
import { DEPOSIT_ASSETS } from '../lib/money.ts';
import { readinessReport } from '../lib/real-money.ts';

const router = Router();
router.use((req, _res, next) => {
  requireAdmin(req);
  next();
});

function adminDeposit(row: any) {
  const user = row.email ? row : getDb().get<any>('SELECT email, full_name FROM users WHERE id = ?', [row.user_id])!;
  return {
    ...serializeDeposit(row),
    userId: row.user_id,
    userEmail: user.email,
    userName: user.full_name,
    createdAt: row.created_at,
    requestedAt: row.created_at,
  };
}

function adminWithdrawal(row: any) {
  return {
    ...serializeWithdrawal(row),
    userId: row.user_id,
    userEmail: row.email,
    userName: row.full_name,
  };
}

router.get(
  '/overview',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireAdmin(req);
    const pendingDeposits = db.get<any>(`SELECT COUNT(*) AS count, COALESCE(SUM(amount_usd_cents), 0) AS total FROM deposits WHERE status IN ('pending', 'review')`)!;
    const pendingWithdrawals = db.get<any>(`SELECT COUNT(*) AS count, COALESCE(SUM(amount_usd_cents), 0) AS total FROM withdrawals WHERE status IN ('pending', 'approved')`)!;
    const totals = db.get<any>(`SELECT COUNT(*) AS users, COALESCE(SUM(available_cents), 0) AS available, COALESCE(SUM(reserved_cents), 0) AS reserved FROM accounts`)!;
    const exceptions = db.get<any>('SELECT COUNT(*) AS count FROM deposit_exceptions WHERE resolved_at IS NULL')!;
    const outbox = db.get<any>('SELECT COUNT(*) AS count FROM email_outbox')!;
    const clockOffset = Number(db.getSetting('clock_offset_ms', 0)) || 0;
    const recentActivity = db.all<any>(
      `SELECT a.*, u.email AS actor_email FROM activity_log a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.created_at DESC LIMIT 20`,
    );
    res.json({
      queues: {
        pendingDeposits: pendingDeposits.count,
        pendingDepositsUsd: pendingDeposits.total / 100,
        pendingWithdrawals: pendingWithdrawals.count,
        pendingWithdrawalsUsd: pendingWithdrawals.total / 100,
        unreadSupport: unreadSupportForAdmin(db),
        depositExceptions: exceptions.count,
      },
      totals: {
        users: totals.users,
        availableUsd: totals.available / 100,
        reservedUsd: totals.reserved / 100,
      },
      clock: { offsetMs: clockOffset, now: db.now(), simulated: clockOffset !== 0 },
      outboxCount: outbox.count,
      securityCheckExpiresAt: db.get<any>('SELECT expires_at FROM security_checks WHERE user_id = ? AND expires_at > ? ORDER BY verified_at DESC LIMIT 1', [admin.id, Date.now()])?.expires_at ?? null,
      recentActivity: recentActivity.map((entry) => ({
        id: entry.id,
        action: entry.action,
        actorEmail: entry.actor_email,
        targetType: entry.target_type,
        targetId: entry.target_id,
        reason: entry.reason,
        createdAt: entry.created_at,
      })),
      market: marketHealth(db),
      readiness: readinessReport(),
    });
  }),
);

router.get(
  '/readiness',
  wrap((_req, res) => {
    res.json(readinessReport());
  }),
);

router.get(
  '/deposits',
  wrap((req, res) => {
    const db = getDb();
    const status = String(req.query.status ?? '');
    const rows = db.all<any>(
      `SELECT d.*, u.email, u.full_name FROM deposits d JOIN users u ON u.id = d.user_id
       ${status ? 'WHERE d.status = ?' : ''} ORDER BY d.created_at DESC LIMIT 200`,
      status ? [status] : [],
    );
    res.json({ deposits: rows.map(adminDeposit) });
  }),
);

router.post(
  '/deposits/:id/approve',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const deposit = approveDeposit(db, req.params.id, admin.id);
    res.json({ deposit: adminDeposit(deposit) });
  }),
);

router.post(
  '/deposits/:id/reject',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const deposit = rejectDeposit(db, req.params.id, admin.id, requireString(req.body?.reason, 'Reason', 400));
    res.json({ deposit: adminDeposit(deposit) });
  }),
);

router.post(
  '/deposits/:id/reprice',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const deposit = recheckDepositQuote(db, req.params.id, admin.id);
    res.json({ deposit: adminDeposit(deposit) });
  }),
);

router.post(
  '/deposits/:id/adjust-usd',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const deposit = adjustDepositUsd(
      db,
      req.params.id,
      Math.round(Number(req.body?.amountUsd) * 100),
      admin.id,
      requireString(req.body?.reason, 'Reason', 400),
    );
    res.json({ deposit: adminDeposit(deposit) });
  }),
);

router.get(
  '/deposit-exceptions',
  wrap((req, res) => {
    const db = getDb();
    res.json({
      exceptions: db.all<any>(
        `SELECT e.*, c.tx_hash, c.asset, c.network, c.to_address, c.amount_atomic, c.decimals
         FROM deposit_exceptions e LEFT JOIN chain_events c ON c.id = e.chain_event_id
         ORDER BY e.created_at DESC LIMIT 100`,
      ),
    });
  }),
);

router.post(
  '/deposit-exceptions/:id/resolve',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const resolution = requireString(req.body?.resolution, 'Resolution', 400);
    const exception = db.get<any>('SELECT * FROM deposit_exceptions WHERE id = ?', [req.params.id]);
    if (!exception) throw new ApiError(404, 'Exception not found');
    db.run('UPDATE deposit_exceptions SET resolved_at = ?, resolved_by = ?, resolution = ? WHERE id = ?', [
      db.now(),
      admin.id,
      resolution,
      req.params.id,
    ]);
    res.json({ ok: true });
  }),
);

router.get(
  '/withdrawals',
  wrap((req, res) => {
    const db = getDb();
    const status = String(req.query.status ?? '');
    const rows = db.all<any>(
      `SELECT w.*, u.email, u.full_name FROM withdrawals w JOIN users u ON u.id = w.user_id
       ${status ? 'WHERE w.status = ?' : ''} ORDER BY w.requested_at DESC LIMIT 200`,
      status ? [status] : [],
    );
    res.json({ withdrawals: rows.map(adminWithdrawal) });
  }),
);

router.post(
  '/withdrawals/:id/approve',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const withdrawal = approveWithdrawal(db, req.params.id, admin.id);
    res.json({ withdrawal: adminWithdrawal({ ...withdrawal, email: null, full_name: null }) });
  }),
);

router.post(
  '/withdrawals/:id/decline',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const withdrawal = declineWithdrawal(db, req.params.id, admin.id, requireString(req.body?.reason, 'Reason', 400));
    res.json({ withdrawal: serializeWithdrawal(withdrawal) });
  }),
);

router.post(
  '/withdrawals/:id/payout',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const withdrawal = confirmWithdrawalPayout(db, req.params.id, admin.id, requireString(req.body?.txHash, 'Payout transaction hash', 200));
    res.json({ withdrawal: serializeWithdrawal(withdrawal) });
  }),
);

router.get(
  '/users',
  wrap((req, res) => {
    const db = getDb();
    res.json({ users: searchUsers(db, String(req.query.q ?? '')) });
  }),
);

router.get(
  '/users/:id',
  wrap((req, res) => {
    const db = getDb();
    res.json({ user: userDetail(db, req.params.id) });
  }),
);

router.post(
  '/users/:id/adjust',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const amountCents = Math.round(Number(req.body?.amountUsd) * 100);
    const result = adminAdjustBalance(db, admin.id, req.params.id, amountCents, requireString(req.body?.reason, 'Reason', 400));
    res.json({ user: result.user, ledger: result.entry });
  }),
);

router.post(
  '/users/:id/pin-reset',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const user = setPinResetRequired(db, admin.id, req.params.id, Boolean(req.body?.required), requireString(req.body?.reason, 'Reason', 400));
    res.json({ user });
  }),
);

router.get(
  '/vouchers',
  wrap((req, res) => {
    const db = getDb();
    res.json({ vouchers: listVouchers(db) });
  }),
);

router.post(
  '/vouchers',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const voucher = createVoucher(db, admin.id, {
      amountCents: Math.round(Number(req.body?.amountUsd) * 100),
      code: req.body?.code ? String(req.body.code) : undefined,
      expiresInDays: Number(req.body?.expiresInDays) || 14,
      note: req.body?.note ? String(req.body.note) : undefined,
    });
    res.status(201).json({ voucher });
  }),
);

router.post(
  '/vouchers/:id/void',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    voidVoucher(db, admin.id, req.params.id);
    res.json({ ok: true });
  }),
);

router.get(
  '/support/threads',
  wrap((req, res) => {
    const db = getDb();
    res.json({ threads: listAllThreads(db) });
  }),
);

router.get(
  '/support/threads/:id',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireAdmin(req);
    res.json({ thread: getThread(db, req.params.id, admin.id, 'admin') });
  }),
);

router.post(
  '/support/threads/:id/messages',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireAdmin(req);
    const result = replyToThread(db, req.params.id, admin.id, 'admin', requireString(req.body?.body, 'Message', 4000));
    res.status(201).json(result);
  }),
);

router.post(
  '/support/threads/:id/status',
  wrap((req, res) => {
    const db = getDb();
    requireAdmin(req);
    const status = String(req.body?.status ?? '');
    if (!['open', 'waiting', 'closed'].includes(status)) throw new ApiError(400, 'Invalid status');
    setThreadStatus(db, req.params.id, status as any);
    res.json({ ok: true });
  }),
);

router.get(
  '/outbox',
  wrap((req, res) => {
    const db = getDb();
    res.json({
      emails: db.all<any>('SELECT * FROM email_outbox ORDER BY created_at DESC LIMIT 200').map((row) => ({
        id: row.id,
        to: row.to_email,
        subject: row.subject,
        body: row.body,
        kind: row.kind,
        status: row.status,
        createdAt: row.created_at,
      })),
    });
  }),
);

router.get(
  '/activity',
  wrap((req, res) => {
    const db = getDb();
    res.json({
      activity: db.all<any>(
        `SELECT a.*, u.email AS actor_email FROM activity_log a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.created_at DESC LIMIT 300`,
      ),
    });
  }),
);

router.get(
  '/settings',
  wrap((req, res) => {
    const db = getDb();
    res.json({
      depositCoins: coinConfig(db),
      providers: marketHealth(db),
      assets: db.all<any>('SELECT * FROM assets ORDER BY sort_order'),
      clockOffsetMs: Number(db.getSetting('clock_offset_ms', 0)) || 0,
      freshnessSeconds: Number(db.getSetting('market_freshness_seconds', 15)),
      simulateAutopay: Boolean(db.getSetting('simulate_autopay', false)),
    });
  }),
);

router.get(
  '/settings/deposit-pools',
  wrap((_req, res) => {
    const db = getDb();
    const coins = coinConfig(db).map((coin) => {
      const stats = db.get<any>(
        `SELECT COUNT(*) AS total, SUM(CASE WHEN assigned_deposit_id IS NULL THEN 1 ELSE 0 END) AS available
         FROM deposit_addresses WHERE asset = ? AND network = ?`,
        [coin.asset, coin.network],
      );
      return { ...coin, total: Number(stats?.total ?? 0), available: Number(stats?.available ?? 0) };
    });
    res.json({ coins });
  }),
);

router.post(
  '/settings/deposit-pools/addresses',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const asset = DEPOSIT_ASSETS.find((entry) => entry.asset === req.body?.asset && entry.network === req.body?.network);
    if (!asset) throw new ApiError(400, 'Unsupported coin or network');
    const addresses = String(req.body?.addresses ?? '')
      .split(/[\s,]+/)
      .filter(Boolean);
    if (!addresses.length) throw new ApiError(400, 'Add at least one address');
    let added: string[] = [];
    try {
      added = addAddresses(db, asset, addresses);
    } catch (error) {
      throw new ApiError(400, (error as Error).message, 'invalid_address');
    }
    logActivity(db, {
      actorId: admin.id,
      action: 'deposit_pool.add_addresses',
      targetType: 'deposit_address_pool',
      targetId: `${asset.asset}:${asset.network}`,
      reason: `Added ${added.length} test addresses`,
    });
    res.status(201).json({ added: added.length });
  }),
);

router.put(
  '/settings/deposit-coins',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const coins = Array.isArray(req.body?.coins) ? req.body.coins : [];
    saveCoinConfig(db, coins, admin.id);
    res.json({ depositCoins: coinConfig(db) });
  }),
);

router.put(
  '/settings/market',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    for (const provider of Array.isArray(req.body?.providers) ? req.body.providers : []) {
      if (!provider?.key) continue;
      db.run('UPDATE providers SET enabled = ?, status = ? WHERE key = ?', [
        provider.enabled ? 1 : 0,
        provider.enabled ? 'configured' : 'disabled',
        String(provider.key),
      ]);
    }
    for (const asset of Array.isArray(req.body?.assets) ? req.body.assets : []) {
      if (!asset?.symbol) continue;
      db.run('UPDATE assets SET provider = COALESCE(?, provider), provider_symbol = ?, availability = COALESCE(?, availability), enabled = ? WHERE symbol = ?', [
        asset.provider ?? null,
        asset.providerSymbol ?? null,
        asset.availability ?? null,
        asset.enabled ? 1 : 0,
        String(asset.symbol),
      ]);
    }
    db.setSetting('market_freshness_seconds', Math.max(5, Number(req.body?.freshnessSeconds) || 15), admin.id);
    res.json({ providers: marketHealth(db), assets: db.all<any>('SELECT * FROM assets ORDER BY sort_order') });
  }),
);

router.post(
  '/clock',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const days = Number(req.body?.advanceDays ?? 0);
    const reset = Boolean(req.body?.reset);
    if (reset) db.setSetting('clock_offset_ms', 0, admin.id);
    else if (Number.isFinite(days) && days !== 0) {
      const current = Number(db.getSetting('clock_offset_ms', 0)) || 0;
      db.setSetting('clock_offset_ms', current + Math.round(days * 86_400_000), admin.id);
    }
    const results = { plans: runPlanEngine(db), trades: settleDueTrades(db), expiredDeposits: expireStaleDeposits(db) };
    res.json({ clock: { offsetMs: db.getSetting('clock_offset_ms', 0), now: db.now() }, results });
  }),
);

router.post(
  '/chain/events',
  wrap((req, res) => {
    const db = getDb();
    requireFreshSecurityCheck(req, db);
    const result = ingestChainEvent(db, {
      network: requireString(req.body?.network, 'Network', 40),
      asset: requireString(req.body?.asset, 'Asset', 20),
      txHash: requireString(req.body?.txHash, 'Transaction hash', 200),
      toAddress: requireString(req.body?.toAddress, 'Destination address', 120),
      amount: requireString(req.body?.amount, 'Amount', 40),
      note: 'Created from admin demo chain tool',
    });
    res.status(201).json(result);
  }),
);

router.post(
  '/plans/run',
  wrap((req, res) => {
    const db = getDb();
    requireFreshSecurityCheck(req, db);
    res.json(runPlanEngine(db));
  }),
);

router.post(
  '/market/refresh',
  wrap(async (req, res) => {
    const db = getDb();
    await refreshCryptoQuotes(db);
    res.json({ providers: marketHealth(db) });
  }),
);

router.get(
  '/invites',
  wrap((req, res) => {
    const db = getDb();
    res.json({ invites: listInvites(db) });
  }),
);

router.post(
  '/invites',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireFreshSecurityCheck(req, db);
    const invite = createInvite(db, admin.id, requireString(req.body?.note, 'Note', 200), Number(req.body?.ttlDays) || 14);
    res.status(201).json({ invite });
  }),
);

router.post(
  '/security-check',
  wrap((req, res) => {
    const db = getDb();
    const admin = requireAdmin(req);
    const row = db.get<any>('SELECT * FROM users WHERE id = ?', [admin.id])!;
    if (!verifyPassword(String(req.body?.password ?? ''), row.password_hash, row.password_salt)) {
      throw new ApiError(403, 'Password is incorrect', 'bad_password');
    }
    res.json({ expiresAt: recordSecurityCheck(db, admin.id) });
  }),
);

export default router;
