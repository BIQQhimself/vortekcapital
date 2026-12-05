import { id, type Db, type Row } from './db.ts';
import { ApiError, getAccount, logActivity, releaseFunds, requireCents, reserveFunds, settleReservation } from './ledger.ts';
import { WITHDRAWAL_ASSET } from './money.ts';
import { hashPassword, verifyPassword } from './auth.ts';
import { notify, queueEmail } from './notify.ts';

const PIN_MAX_FAILURES = 5;
const PIN_LOCK_MS = 15 * 60 * 1000;

export function withdrawalOptions() {
  return {
    asset: WITHDRAWAL_ASSET.asset,
    network: WITHDRAWAL_ASSET.network,
    networkLabel: WITHDRAWAL_ASSET.networkLabel,
    feeCents: WITHDRAWAL_ASSET.feeCents,
    minCents: WITHDRAWAL_ASSET.minCents,
    maxCents: WITHDRAWAL_ASSET.maxCents,
    manualApproval: true,
  };
}

export function pinStatus(db: Db, userId: string) {
  const user = db.get<Row>('SELECT withdrawal_pin_hash, pin_locked_until, pin_reset_required FROM users WHERE id = ?', [userId])!;
  return {
    isSet: Boolean(user.withdrawal_pin_hash),
    lockedUntil: user.pin_locked_until && user.pin_locked_until > db.now() ? user.pin_locked_until : null,
    resetRequired: Boolean(user.pin_reset_required),
  };
}

function assertPinFormat(pin: string) {
  if (!/^\d{6}$/.test(pin)) throw new ApiError(400, 'Choose a 6-digit PIN', 'invalid_pin_format');
}

export function setPin(db: Db, userId: string, pin: string, currentPassword: string) {
  assertPinFormat(pin);
  const user = db.get<Row>('SELECT * FROM users WHERE id = ?', [userId])!;
  if (!verifyPassword(currentPassword, user.password_hash, user.password_salt)) {
    throw new ApiError(403, 'Your account password is incorrect', 'bad_password');
  }
  const { hash, salt } = hashPassword(pin);
  db.run(
    'UPDATE users SET withdrawal_pin_hash = ?, withdrawal_pin_salt = ?, pin_failed_attempts = 0, pin_locked_until = NULL, pin_reset_required = 0 WHERE id = ?',
    [hash, salt, userId],
  );
  logActivity(db, { actorId: userId, actorRole: user.role, action: 'withdrawal_pin.set', targetType: 'user', targetId: userId });
  return pinStatus(db, userId);
}

export function verifyPin(db: Db, userId: string, pin: string, ip: string | null) {
  const now = Date.now();
  const user = db.get<Row>('SELECT * FROM users WHERE id = ?', [userId])!;
  if (!user.withdrawal_pin_hash || !user.withdrawal_pin_salt) {
    throw new ApiError(409, 'Set a withdrawal PIN before requesting a withdrawal', 'pin_not_set');
  }
  if (user.pin_locked_until && user.pin_locked_until > now) {
    throw new ApiError(429, 'Too many incorrect PIN attempts. Try again later.', 'pin_locked');
  }
  const recentFailures = db.get<{ count: number }>(
    'SELECT COUNT(*) AS count FROM pin_attempts WHERE user_id = ? AND success = 0 AND created_at > ?',
    [userId, now - PIN_LOCK_MS],
  )!.count;

  const ok = verifyPassword(pin, user.withdrawal_pin_hash, user.withdrawal_pin_salt);
  db.run('INSERT INTO pin_attempts (id, user_id, kind, success, ip, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
    id('pin'),
    userId,
    'withdrawal',
    ok ? 1 : 0,
    ip,
    now,
  ]);
  if (!ok) {
    const failures = recentFailures + 1;
    db.run('UPDATE users SET pin_failed_attempts = ?, pin_locked_until = ? WHERE id = ?', [
      failures,
      failures >= PIN_MAX_FAILURES ? now + PIN_LOCK_MS : null,
      userId,
    ]);
    throw new ApiError(403, failures >= PIN_MAX_FAILURES ? 'Too many incorrect PIN attempts. Locked for 15 minutes.' : 'Incorrect PIN', 'bad_pin');
  }
  db.run('UPDATE users SET pin_failed_attempts = 0, pin_locked_until = NULL WHERE id = ?', [userId]);
  return now;
}

export function requestWithdrawal(
  db: Db,
  userId: string,
  input: { amountCents: number; destination: string; pin: string; idempotencyKey?: string },
  ip: string | null,
) {
  const amount = requireCents(input.amountCents, 'Amount');
  if (amount < WITHDRAWAL_ASSET.minCents) {
    throw new ApiError(400, `Minimum withdrawal is $${(WITHDRAWAL_ASSET.minCents / 100).toFixed(2)}`);
  }
  if (amount > WITHDRAWAL_ASSET.maxCents) {
    throw new ApiError(400, `Maximum withdrawal is $${(WITHDRAWAL_ASSET.maxCents / 100).toFixed(2)} per request`);
  }
  const destination = String(input.destination ?? '').trim();
  if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(destination)) {
    throw new ApiError(400, 'Enter a valid TRON (TRC-20) address starting with T', 'invalid_address');
  }
  const pinVerifiedAt = verifyPin(db, userId, input.pin, ip);
  const fee = WITHDRAWAL_ASSET.feeCents;
  const net = amount - fee;
  if (net <= 0) throw new ApiError(400, 'Amount must be greater than the network fee');

  const withdrawalId = id('wd');
  const idempotencyKey = input.idempotencyKey?.trim() || `withdrawal-request:${withdrawalId}`;

  return db.tx(() => {
    const existing = db.get<Row>('SELECT * FROM withdrawals WHERE idempotency_key = ?', [idempotencyKey]);
    if (existing) return existing;
    const account = getAccount(db, userId);
    if (account.available_cents < amount) throw new ApiError(409, 'Insufficient available balance', 'insufficient_funds');
    reserveFunds(db, {
      userId,
      amountCents: amount,
      kind: 'withdrawal_reserve',
      refType: 'withdrawal',
      refId: withdrawalId,
      reason: 'Withdrawal requested',
      idempotencyKey: `withdrawal-reserve:${withdrawalId}`,
    });
    db.run(
      `INSERT INTO withdrawals (id, user_id, asset, network, destination, amount_usd_cents, fee_cents, net_cents, status,
        pin_verified_at, requested_at, idempotency_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      [withdrawalId, userId, WITHDRAWAL_ASSET.asset, WITHDRAWAL_ASSET.network, destination, amount, fee, net, pinVerifiedAt, db.now(), idempotencyKey],
    );
    const admins = db.all<Row>(`SELECT id FROM users WHERE role = 'admin'`);
    for (const admin of admins) {
      notify(db, {
        userId: admin.id,
        kind: 'admin_withdrawal_pending',
        title: 'Withdrawal awaiting review',
        body: `$${(amount / 100).toFixed(2)} to ${destination.slice(0, 6)}…${destination.slice(-4)}`,
        link: '/admin/withdrawals',
        dedupeKey: `admin-withdrawal:${withdrawalId}`,
      });
    }
    return db.get<Row>('SELECT * FROM withdrawals WHERE id = ?', [withdrawalId])!;
  });
}

export function approveWithdrawal(db: Db, withdrawalId: string, adminId: string) {
  return db.tx(() => {
    const withdrawal = db.get<Row>('SELECT * FROM withdrawals WHERE id = ?', [withdrawalId]);
    if (!withdrawal) throw new ApiError(404, 'Withdrawal not found');
    if (withdrawal.status !== 'pending') throw new ApiError(409, `Withdrawal is ${withdrawal.status}`, 'invalid_state');
    db.run(`UPDATE withdrawals SET status = 'approved', reviewed_by = ?, reviewed_at = ? WHERE id = ?`, [adminId, db.now(), withdrawalId]);
    notify(db, {
      userId: withdrawal.user_id,
      kind: 'withdrawal_approved',
      title: 'Withdrawal approved',
      body: 'Approved. Payout confirmation is a separate step; your funds stay reserved until the payout is confirmed.',
      link: '/transactions',
      dedupeKey: `withdrawal-approved:${withdrawalId}`,
    });
    logActivity(db, { actorId: adminId, actorRole: 'admin', action: 'withdrawal.approve', targetType: 'withdrawal', targetId: withdrawalId });
    return db.get<Row>('SELECT * FROM withdrawals WHERE id = ?', [withdrawalId])!;
  });
}

export function confirmWithdrawalPayout(db: Db, withdrawalId: string, adminId: string, txHash: string) {
  const hash = String(txHash ?? '').trim();
  if (hash.length < 8) throw new ApiError(400, 'Enter the testnet payout transaction hash');
  return db.tx(() => {
    const withdrawal = db.get<Row>('SELECT * FROM withdrawals WHERE id = ?', [withdrawalId]);
    if (!withdrawal) throw new ApiError(404, 'Withdrawal not found');
    if (withdrawal.status === 'payout_confirmed') throw new ApiError(409, 'Payout already confirmed', 'already_confirmed');
    if (withdrawal.status !== 'approved') throw new ApiError(409, 'Approve the withdrawal before confirming payout', 'invalid_state');
    settleReservation(db, {
      userId: withdrawal.user_id,
      amountCents: withdrawal.amount_usd_cents,
      kind: 'withdrawal_payout',
      refType: 'withdrawal',
      refId: withdrawalId,
      reason: `Payout confirmed ${hash}`,
      actorId: adminId,
      idempotencyKey: `withdrawal-payout:${withdrawalId}`,
    });
    db.run(
      `UPDATE withdrawals SET status = 'payout_confirmed', payout_tx_hash = ?, payout_confirmed_at = ?, payout_confirmed_by = ? WHERE id = ?`,
      [hash, db.now(), adminId, withdrawalId],
    );
    const user = db.get<Row>('SELECT * FROM users WHERE id = ?', [withdrawal.user_id])!;
    notify(db, {
      userId: withdrawal.user_id,
      kind: 'withdrawal_paid',
      title: 'Withdrawal sent',
      body: `Your simulated payout of $${(withdrawal.net_cents / 100).toFixed(2)} USDT was confirmed.`,
      link: '/transactions',
      dedupeKey: `withdrawal-paid:${withdrawalId}`,
    });
    queueEmail(db, {
      to: user.email,
      subject: 'Your Vortek Capital demo withdrawal was confirmed',
      kind: 'withdrawal_confirmed',
      refType: 'withdrawal',
      refId: withdrawalId,
      dedupeKey: `email:withdrawal-confirmed:${withdrawalId}`,
      body: [
        `Hi ${user.full_name},`,
        '',
        `Your simulated withdrawal was confirmed on ${WITHDRAWAL_ASSET.networkLabel}.`,
        `Amount: $${(withdrawal.amount_usd_cents / 100).toFixed(2)} USD`,
        `Network fee: $${(withdrawal.fee_cents / 100).toFixed(2)}`,
        `Expected payout: $${(withdrawal.net_cents / 100).toFixed(2)} USDT`,
        `Destination: ${withdrawal.destination}`,
        `Test transaction: ${hash}`,
        '',
        'Demo environment: no real funds moved.',
        '',
        'Vortek Capital',
      ].join('\n'),
    });
    logActivity(db, { actorId: adminId, actorRole: 'admin', action: 'withdrawal.payout_confirmed', targetType: 'withdrawal', targetId: withdrawalId });
    return db.get<Row>('SELECT * FROM withdrawals WHERE id = ?', [withdrawalId])!;
  });
}

export function declineWithdrawal(db: Db, withdrawalId: string, adminId: string, reason: string) {
  if (!reason || reason.trim().length < 4) throw new ApiError(400, 'A reason of at least 4 characters is required');
  return db.tx(() => {
    const withdrawal = db.get<Row>('SELECT * FROM withdrawals WHERE id = ?', [withdrawalId]);
    if (!withdrawal) throw new ApiError(404, 'Withdrawal not found');
    if (withdrawal.status === 'payout_confirmed') throw new ApiError(409, 'Payout already confirmed', 'invalid_state');
    if (withdrawal.status === 'declined') throw new ApiError(409, 'Withdrawal already declined');
    releaseFunds(db, {
      userId: withdrawal.user_id,
      amountCents: withdrawal.amount_usd_cents,
      kind: 'withdrawal_release',
      refType: 'withdrawal',
      refId: withdrawalId,
      reason: reason.trim(),
      actorId: adminId,
      idempotencyKey: `withdrawal-release:${withdrawalId}`,
    });
    db.run(`UPDATE withdrawals SET status = 'declined', reviewed_by = ?, reviewed_at = ?, decline_reason = ? WHERE id = ?`, [
      adminId,
      db.now(),
      reason.trim(),
      withdrawalId,
    ]);
    notify(db, {
      userId: withdrawal.user_id,
      kind: 'withdrawal_declined',
      title: 'Withdrawal declined',
      body: `Reason: ${reason.trim()}. The reserved amount is available again.`,
      link: '/transactions',
      dedupeKey: `withdrawal-declined:${withdrawalId}`,
    });
    logActivity(db, {
      actorId: adminId,
      actorRole: 'admin',
      action: 'withdrawal.decline',
      targetType: 'withdrawal',
      targetId: withdrawalId,
      reason: reason.trim(),
    });
    return db.get<Row>('SELECT * FROM withdrawals WHERE id = ?', [withdrawalId])!;
  });
}

export function serializeWithdrawal(row: Row) {
  const labels: Record<string, string> = {
    pending: 'Awaiting review',
    approved: 'Approved, payout pending',
    payout_confirmed: 'Payout confirmed',
    declined: 'Declined',
    failed: 'Failed',
  };
  return {
    id: row.id,
    asset: row.asset,
    network: row.network,
    networkLabel: WITHDRAWAL_ASSET.networkLabel,
    destination: row.destination,
    amountUsd: row.amount_usd_cents / 100,
    feeUsd: row.fee_cents / 100,
    netUsd: row.net_cents / 100,
    status: row.status,
    statusLabel: labels[row.status] ?? row.status,
    requestedAt: row.requested_at,
    reviewedAt: row.reviewed_at,
    declineReason: row.decline_reason,
    payoutTxHash: row.payout_tx_hash,
    payoutConfirmedAt: row.payout_confirmed_at,
  };
}

export function userWithdrawals(db: Db, userId: string) {
  return db.all<Row>('SELECT * FROM withdrawals WHERE user_id = ? ORDER BY requested_at DESC', [userId]).map(serializeWithdrawal);
}
