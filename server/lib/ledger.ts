import { id, type Db, type Row } from './db.ts';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, message: string, code = 'error', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type Account = { user_id: string; available_cents: number; reserved_cents: number };

export function getAccount(db: Db, userId: string): Account {
  const account = db.get<Account>('SELECT user_id, available_cents, reserved_cents FROM accounts WHERE user_id = ?', [userId]);
  if (!account) throw new ApiError(404, 'Account not found', 'account_missing');
  return account;
}

type EntryInput = {
  userId: string;
  kind: string;
  amountCents?: number;
  reservedDeltaCents?: number;
  refType?: string | null;
  refId?: string | null;
  reason?: string | null;
  actorId?: string | null;
  idempotencyKey: string;
};

/**
 * Applies a balance change and writes an immutable ledger row in the same transaction.
 * Repeating the same idempotency key is a no-op that returns the original entry.
 */
export function applyEntry(db: Db, input: EntryInput) {
  return db.tx(() => {
    const existing = db.get<Row>('SELECT * FROM ledger_entries WHERE idempotency_key = ?', [input.idempotencyKey]);
    if (existing) return { entry: existing, duplicate: true };

    const account = getAccount(db, input.userId);
    const available = account.available_cents + (input.amountCents ?? 0);
    const reserved = account.reserved_cents + (input.reservedDeltaCents ?? 0);
    if (available < 0) throw new ApiError(409, 'Insufficient available balance', 'insufficient_funds');
    if (reserved < 0) throw new ApiError(409, 'Reserved balance cannot go negative', 'invalid_reservation');

    const now = db.now();
    db.run('UPDATE accounts SET available_cents = ?, reserved_cents = ?, updated_at = ? WHERE user_id = ?', [
      available,
      reserved,
      now,
      input.userId,
    ]);
    const entryId = id('led');
    db.run(
      `INSERT INTO ledger_entries
        (id, user_id, kind, amount_cents, available_after_cents, reserved_after_cents, ref_type, ref_id, reason, actor_id, idempotency_key, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entryId,
        input.userId,
        input.kind,
        input.amountCents ?? 0,
        available,
        reserved,
        input.refType ?? null,
        input.refId ?? null,
        input.reason ?? null,
        input.actorId ?? null,
        input.idempotencyKey,
        now,
      ],
    );
    return {
      entry: db.get<Row>('SELECT * FROM ledger_entries WHERE id = ?', [entryId])!,
      duplicate: false,
    };
  });
}

export function reserveFunds(db: Db, input: EntryInput & { amountCents: number }) {
  return applyEntry(db, { ...input, reservedDeltaCents: input.amountCents, amountCents: -input.amountCents });
}

export function releaseFunds(db: Db, input: EntryInput & { amountCents: number }) {
  return applyEntry(db, { ...input, reservedDeltaCents: -input.amountCents, amountCents: input.amountCents });
}

/** Removes reserved money from the platform (payout confirmed) without touching available. */
export function settleReservation(db: Db, input: EntryInput & { amountCents: number }) {
  return applyEntry(db, { ...input, reservedDeltaCents: -input.amountCents, amountCents: 0 });
}

export function requireCents(value: unknown, field: string): number {
  const cents = typeof value === 'number' ? Math.round(value) : Math.round(Number(value));
  if (!Number.isFinite(cents) || cents <= 0) throw new ApiError(400, `${field} must be a positive amount`, 'invalid_amount');
  return cents;
}

export function logActivity(
  db: Db,
  input: {
    actorId?: string | null;
    actorRole?: string | null;
    action: string;
    targetType?: string | null;
    targetId?: string | null;
    reason?: string | null;
    before?: unknown;
    after?: unknown;
    ip?: string | null;
  },
) {
  db.run(
    `INSERT INTO activity_log (id, actor_id, actor_role, action, target_type, target_id, reason, before_json, after_json, ip, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id('act'),
      input.actorId ?? null,
      input.actorRole ?? null,
      input.action,
      input.targetType ?? null,
      input.targetId ?? null,
      input.reason ?? null,
      input.before === undefined ? null : JSON.stringify(input.before),
      input.after === undefined ? null : JSON.stringify(input.after),
      input.ip ?? null,
      db.now(),
    ],
  );
}
