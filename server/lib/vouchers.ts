import { randomBytes } from 'node:crypto';
import { id, type Db, type Row } from './db.ts';
import { ApiError, applyEntry, logActivity, requireCents } from './ledger.ts';
import { notify } from './notify.ts';

export function listVouchers(db: Db) {
  return db.all<Row>('SELECT * FROM vouchers ORDER BY created_at DESC').map((row) => ({
    id: row.id,
    code: row.code,
    amountUsd: row.amount_cents / 100,
    kind: row.kind,
    maxRedemptions: row.max_redemptions,
    redeemedCount: row.redeemed_count,
    status: row.status === 'active' && row.expires_at && row.expires_at < db.now() ? 'expired' : row.status,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    note: row.note,
    redemptions: db.all<Row>(
      `SELECT r.*, u.email, u.full_name FROM voucher_redemptions r JOIN users u ON u.id = r.user_id WHERE r.voucher_id = ? ORDER BY r.redeemed_at DESC`,
      [row.id],
    ),
  }));
}

export function createVoucher(
  db: Db,
  adminId: string,
  input: { amountCents: number; code?: string; expiresInDays?: number; maxRedemptions?: number; note?: string },
) {
  const amount = requireCents(input.amountCents, 'Voucher amount');
  const code = (input.code?.trim() || `VORTEK-${randomBytes(3).toString('hex').toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`).toUpperCase();
  if (!/^[A-Z0-9-]{6,32}$/.test(code)) throw new ApiError(400, 'Voucher codes use letters, numbers and dashes');
  const max = Math.max(1, Math.min(1, Number(input.maxRedemptions) || 1));
  const days = Math.max(1, Math.min(90, Number(input.expiresInDays) || 14));
  if (db.get<Row>('SELECT id FROM vouchers WHERE code = ?', [code])) throw new ApiError(409, 'That voucher code already exists');
  const voucherId = id('vch');
  db.run(
    `INSERT INTO vouchers (id, code, amount_cents, kind, max_redemptions, expires_at, status, created_by, created_at, note)
     VALUES (?, ?, ?, 'credit', ?, ?, 'active', ?, ?, ?)`,
    [voucherId, code, amount, max, db.now() + days * 86_400_000, adminId, db.now(), input.note ?? null],
  );
  logActivity(db, {
    actorId: adminId,
    actorRole: 'admin',
    action: 'voucher.create',
    targetType: 'voucher',
    targetId: voucherId,
    after: { code, amountCents: amount, expiresInDays: days },
  });
  return listVouchers(db).find((voucher) => voucher.id === voucherId)!;
}

export function voidVoucher(db: Db, adminId: string, voucherId: string) {
  const voucher = db.get<Row>('SELECT * FROM vouchers WHERE id = ?', [voucherId]);
  if (!voucher) throw new ApiError(404, 'Voucher not found');
  db.run(`UPDATE vouchers SET status = 'void' WHERE id = ?`, [voucherId]);
  logActivity(db, { actorId: adminId, actorRole: 'admin', action: 'voucher.void', targetType: 'voucher', targetId: voucherId });
}

/** Single-use redemption: the conditional update makes concurrent double-spend impossible. */
export function redeemVoucher(db: Db, userId: string, rawCode: string) {
  const code = String(rawCode ?? '').trim().toUpperCase();
  if (!code) throw new ApiError(400, 'Enter a voucher code');
  return db.tx(() => {
    const voucher = db.get<Row>('SELECT * FROM vouchers WHERE code = ?', [code]);
    if (!voucher) throw new ApiError(404, 'That voucher code was not found', 'voucher_not_found');
    if (voucher.status !== 'active') throw new ApiError(409, 'That voucher is no longer active', 'voucher_inactive');
    if (voucher.expires_at && voucher.expires_at < db.now()) throw new ApiError(410, 'That voucher has expired', 'voucher_expired');
    if (db.get<Row>('SELECT id FROM voucher_redemptions WHERE voucher_id = ? AND user_id = ?', [voucher.id, userId])) {
      throw new ApiError(409, 'You already redeemed this voucher', 'voucher_already_redeemed');
    }
    const update = db.run(`UPDATE vouchers SET redeemed_count = redeemed_count + 1 WHERE id = ? AND redeemed_count < max_redemptions AND status = 'active'`, [
      voucher.id,
    ]);
    if (Number(update.changes) !== 1) throw new ApiError(409, 'That voucher has already been fully redeemed', 'voucher_exhausted');

    const redemptionId = id('red');
    const { entry } = applyEntry(db, {
      userId,
      amountCents: voucher.amount_cents,
      kind: 'voucher_credit',
      refType: 'voucher',
      refId: voucher.id,
      reason: `Voucher ${code} redeemed`,
      idempotencyKey: `voucher-redeem:${voucher.id}:${userId}`,
    });
    db.run(
      `INSERT INTO voucher_redemptions (id, voucher_id, user_id, amount_cents, redeemed_at, ledger_id) VALUES (?, ?, ?, ?, ?, ?)`,
      [redemptionId, voucher.id, userId, voucher.amount_cents, db.now(), entry.id],
    );
    notify(db, {
      userId,
      kind: 'voucher_redeemed',
      title: 'Voucher redeemed',
      body: `$${(voucher.amount_cents / 100).toFixed(2)} in demo funds was added to your balance.`,
      link: '/dashboard',
      dedupeKey: `voucher-redeemed:${voucher.id}:${userId}`,
    });
    logActivity(db, {
      actorId: userId,
      actorRole: 'user',
      action: 'voucher.redeem',
      targetType: 'voucher',
      targetId: voucher.id,
      after: { amountCents: voucher.amount_cents },
    });
    return { amountUsd: voucher.amount_cents / 100, voucherId: voucher.id };
  });
}
