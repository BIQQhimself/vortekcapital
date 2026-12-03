import { id, type Db, type Row } from './db.ts';
import { ApiError, applyEntry, logActivity } from './ledger.ts';
import { hashPassword, verifyPassword } from './auth.ts';
import { getAccount } from './ledger.ts';

export type PublicUser = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: 'user' | 'admin';
  status: string;
  isTester: boolean;
  passwordResetRequired: boolean;
  createdAt: number;
  availableUsd: number;
  reservedUsd: number;
  pinSet: boolean;
  pinResetRequired: boolean;
};

export function toPublicUser(db: Db, row: Row): PublicUser {
  const account = getAccount(db, row.id);
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone,
    role: row.role,
    status: row.status,
    isTester: Boolean(row.is_tester),
    passwordResetRequired: Boolean(row.password_reset_required),
    createdAt: row.created_at,
    availableUsd: account.available_cents / 100,
    reservedUsd: account.reserved_cents / 100,
    pinSet: Boolean(row.withdrawal_pin_hash),
    pinResetRequired: Boolean(row.pin_reset_required),
  };
}

export function registerUser(
  db: Db,
  input: { email: string; password: string; fullName: string; phone?: string; inviteCode: string },
) {
  const email = String(input.email ?? '').trim().toLowerCase();
  const fullName = String(input.fullName ?? '').trim();
  const inviteCode = String(input.inviteCode ?? '').trim().toUpperCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new ApiError(400, 'Enter a valid email address');
  if (fullName.length < 2) throw new ApiError(400, 'Enter your name');
  if (String(input.password ?? '').length < 10) throw new ApiError(400, 'Use a password of at least 10 characters');
  if (!inviteCode) throw new ApiError(400, 'An invite code is required in private testing', 'invite_required');

  return db.tx(() => {
    const invite = db.get<Row>('SELECT * FROM invite_codes WHERE code = ?', [inviteCode]);
    if (!invite) throw new ApiError(403, 'That invite code is not valid', 'invalid_invite');
    if (invite.used_by) throw new ApiError(409, 'That invite code was already used', 'invite_used');
    if (invite.expires_at && invite.expires_at < db.now()) throw new ApiError(410, 'That invite code has expired', 'invite_expired');
    if (db.get<Row>('SELECT id FROM users WHERE email = ?', [email])) throw new ApiError(409, 'An account with that email already exists', 'email_taken');

    const userId = id('usr');
    const { hash, salt } = hashPassword(input.password);
    const now = db.now();
    db.run(
      `INSERT INTO users (id, email, password_hash, password_salt, full_name, phone, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'user', ?)`,
      [userId, email, hash, salt, fullName, input.phone?.trim() || null, now],
    );
    db.run('INSERT INTO accounts (user_id, available_cents, reserved_cents, updated_at) VALUES (?, 0, 0, ?)', [userId, now]);
    db.run('UPDATE invite_codes SET used_by = ?, used_at = ? WHERE code = ?', [userId, now, inviteCode]);
    logActivity(db, { actorId: userId, actorRole: 'user', action: 'auth.register', targetType: 'user', targetId: userId, ip: null });
    return db.get<Row>('SELECT * FROM users WHERE id = ?', [userId])!;
  });
}

export function authenticate(db: Db, email: string, password: string): Row {
  const user = db.get<Row>('SELECT * FROM users WHERE email = ?', [String(email ?? '').trim().toLowerCase()]);
  if (!user || !verifyPassword(String(password ?? ''), user.password_hash, user.password_salt)) {
    throw new ApiError(401, 'Email or password is incorrect', 'bad_credentials');
  }
  if (user.status !== 'active') throw new ApiError(403, 'This account is suspended', 'suspended');
  db.run('UPDATE users SET last_login_at = ? WHERE id = ?', [db.now(), user.id]);
  return user;
}

export function changePassword(db: Db, userId: string, currentPassword: string, nextPassword: string) {
  if (String(nextPassword ?? '').length < 10) throw new ApiError(400, 'Use a password of at least 10 characters');
  const user = db.get<Row>('SELECT * FROM users WHERE id = ?', [userId])!;
  if (!verifyPassword(String(currentPassword ?? ''), user.password_hash, user.password_salt)) {
    throw new ApiError(403, 'Current password is incorrect', 'bad_password');
  }
  const { hash, salt } = hashPassword(nextPassword);
  db.run('UPDATE users SET password_hash = ?, password_salt = ?, password_reset_required = 0 WHERE id = ?', [hash, salt, userId]);
  logActivity(db, { actorId: userId, actorRole: user.role, action: 'auth.password_change', targetType: 'user', targetId: userId });
}

export function searchUsers(db: Db, query: string) {
  const like = `%${String(query ?? '').trim()}%`;
  const rows = db.all<Row>(
    `SELECT * FROM users WHERE email LIKE ? OR full_name LIKE ? ORDER BY created_at DESC LIMIT 50`,
    [like, like],
  );
  return rows.map((row) => toPublicUser(db, row));
}

export function userDetail(db: Db, userId: string) {
  const row = db.get<Row>('SELECT * FROM users WHERE id = ?', [userId]);
  if (!row) throw new ApiError(404, 'User not found');
  const publicUser = toPublicUser(db, row);
  return {
    ...publicUser,
    activity: db.all<Row>('SELECT * FROM activity_log WHERE target_id = ? OR actor_id = ? ORDER BY created_at DESC LIMIT 50', [userId, userId]),
    adjustments: db
      .all<Row>(`SELECT * FROM ledger_entries WHERE user_id = ? AND kind IN ('admin_adjustment', 'voucher_credit') ORDER BY created_at DESC LIMIT 50`, [userId])
      .map((entry) => ({
        id: entry.id,
        kind: entry.kind,
        amountUsd: entry.amount_cents / 100,
        reason: entry.reason,
        actorId: entry.actor_id,
        createdAt: entry.created_at,
        balanceAfterUsd: entry.available_after_cents / 100,
      })),
    ledger: db.all<Row>('SELECT * FROM ledger_entries WHERE user_id = ? ORDER BY created_at DESC LIMIT 100', [userId]).map((entry) => ({
      id: entry.id,
      kind: entry.kind,
      amountUsd: entry.amount_cents / 100,
      reason: entry.reason,
      createdAt: entry.created_at,
      availableAfterUsd: entry.available_after_cents / 100,
      reservedAfterUsd: entry.reserved_after_cents / 100,
    })),
    supportThreads: db.all<Row>('SELECT id, topic, subject, status, last_message_at FROM support_threads WHERE user_id = ? ORDER BY last_message_at DESC', [userId]),
    deposits: db.all<Row>('SELECT id, asset, amount_crypto, amount_usd_cents, status, created_at FROM deposits WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', [userId]),
    withdrawals: db.all<Row>('SELECT id, amount_usd_cents, status, requested_at FROM withdrawals WHERE user_id = ? ORDER BY requested_at DESC LIMIT 20', [userId]),
  };
}

export function createInvite(db: Db, adminId: string, note: string, ttlDays = 14) {
  const code = `VORTEK-${Math.random().toString(36).slice(2, 8).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  db.run('INSERT INTO invite_codes (code, note, created_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?)', [
    code,
    note,
    adminId,
    db.now(),
    db.now() + ttlDays * 86_400_000,
  ]);
  logActivity(db, { actorId: adminId, actorRole: 'admin', action: 'invite.create', targetType: 'invite', targetId: code, reason: note });
  return db.get<Row>('SELECT * FROM invite_codes WHERE code = ?', [code])!;
}

export function listInvites(db: Db) {
  return db.all<Row>('SELECT * FROM invite_codes ORDER BY created_at DESC LIMIT 100');
}

export function adminAdjustBalance(db: Db, adminId: string, userId: string, cents: number, reason: string) {
  const trimmed = String(reason ?? '').trim();
  if (trimmed.length < 6) throw new ApiError(400, 'A clear reason of at least 6 characters is required', 'reason_required');
  const user = db.get<Row>('SELECT * FROM users WHERE id = ?', [userId]);
  if (!user) throw new ApiError(404, 'User not found');
  const amount = Math.round(cents);
  if (!Number.isFinite(amount) || amount === 0) throw new ApiError(400, 'Adjustment cannot be zero');

  return db.tx(() => {
    const before = getAccount(db, userId);
    const entryId = id('adj');
    const { entry } = applyEntry(db, {
      userId,
      amountCents: amount,
      kind: 'admin_adjustment',
      refType: 'admin',
      refId: adminId,
      reason: trimmed,
      actorId: adminId,
      idempotencyKey: `admin-adjust:${entryId}`,
    });
    logActivity(db, {
      actorId: adminId,
      actorRole: 'admin',
      action: 'balance.adjust',
      targetType: 'user',
      targetId: userId,
      reason: trimmed,
      before: { availableCents: before.available_cents },
      after: { availableCents: entry.available_after_cents, amountCents: amount },
    });
    return { entry, user: toPublicUser(db, db.get<Row>('SELECT * FROM users WHERE id = ?', [userId])!) };
  });
}

export function setPinResetRequired(db: Db, adminId: string, userId: string, required: boolean, reason: string) {
  const user = db.get<Row>('SELECT * FROM users WHERE id = ?', [userId]);
  if (!user) throw new ApiError(404, 'User not found');
  db.run('UPDATE users SET pin_reset_required = ? WHERE id = ?', [required ? 1 : 0, userId]);
  logActivity(db, {
    actorId: adminId,
    actorRole: 'admin',
    action: required ? 'withdrawal_pin.reset_requested' : 'withdrawal_pin.reset_cancelled',
    targetType: 'user',
    targetId: userId,
    reason,
  });
  return toPublicUser(db, db.get<Row>('SELECT * FROM users WHERE id = ?', [userId])!);
}
