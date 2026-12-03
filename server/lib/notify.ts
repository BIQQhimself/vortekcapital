import { id, type Db, type Row } from './db.ts';

export function notify(
  db: Db,
  input: { userId: string; kind: string; title: string; body: string; link?: string; dedupeKey: string },
) {
  db.run(
    `INSERT INTO notifications (id, user_id, kind, title, body, link, created_at, dedupe_key)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, dedupe_key) DO NOTHING`,
    [id('ntf'), input.userId, input.kind, input.title, input.body, input.link ?? null, db.now(), input.dedupeKey],
  );
}

/** Captures a staging email. Nothing leaves the process: the outbox is the delivery surface. */
export function queueEmail(
  db: Db,
  input: { to: string; subject: string; body: string; kind: string; refType: string; refId: string; dedupeKey: string },
) {
  db.run(
    `INSERT INTO email_outbox (id, to_email, subject, body, kind, ref_type, ref_id, status, created_at, dedupe_key)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'captured', ?, ?)
     ON CONFLICT(dedupe_key) DO NOTHING`,
    [id('mail'), input.to, input.subject, input.body, input.kind, input.refType, input.refId, db.now(), input.dedupeKey],
  );
}

export function listNotifications(db: Db, userId: string) {
  return db.all<Row>('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100', [userId]).map((row) => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    link: row.link,
    readAt: row.read_at,
    createdAt: row.created_at,
  }));
}

export function unreadNotificationCount(db: Db, userId: string): number {
  return db.get<{ count: number }>('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL', [userId])!.count;
}
