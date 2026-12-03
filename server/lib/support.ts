import { id, type Db, type Row } from './db.ts';
import { ApiError } from './ledger.ts';
import { notify } from './notify.ts';

export const SUPPORT_TOPICS = ['deposit', 'withdrawal', 'pin', 'trading', 'plans', 'other'] as const;

export function listUserThreads(db: Db, userId: string) {
  return db.all<Row>('SELECT * FROM support_threads WHERE user_id = ? ORDER BY last_message_at DESC', [userId]).map(serializeThread);
}

export function listAllThreads(db: Db) {
  return db
    .all<Row>(
      `SELECT t.*, u.email, u.full_name FROM support_threads t JOIN users u ON u.id = t.user_id ORDER BY t.unread_admin DESC, t.last_message_at DESC`,
    )
    .map((row) => ({ ...serializeThread(row), userEmail: row.email, userName: row.full_name }));
}

function serializeThread(row: Row) {
  return {
    id: row.id,
    userId: row.user_id,
    topic: row.topic,
    subject: row.subject,
    status: row.status,
    unreadAdmin: row.unread_admin,
    unreadUser: row.unread_user,
    lastMessageAt: row.last_message_at,
    createdAt: row.created_at,
  };
}

export function createThread(db: Db, userId: string, input: { topic: string; subject: string; body: string }) {
  const topic = SUPPORT_TOPICS.includes(input.topic as any) ? input.topic : 'other';
  const subject = String(input.subject ?? '').trim().slice(0, 120) || 'New support request';
  const body = String(input.body ?? '').trim();
  if (body.length < 5) throw new ApiError(400, 'Tell us what you need help with');
  const threadId = id('thr');
  db.tx(() => {
    const now = db.now();
    db.run(
      `INSERT INTO support_threads (id, user_id, topic, subject, status, unread_admin, unread_user, last_message_at, created_at)
       VALUES (?, ?, ?, ?, 'open', 1, 0, ?, ?)`,
      [threadId, userId, topic, subject, now, now],
    );
    db.run(`INSERT INTO support_messages (id, thread_id, sender_id, sender_role, body, created_at) VALUES (?, ?, ?, 'user', ?, ?)`, [
      id('msg'),
      threadId,
      userId,
      body,
      now,
    ]);
  });
  return getThread(db, threadId, userId, 'user');
}

export function getThread(db: Db, threadId: string, viewerId: string, role: 'user' | 'admin') {
  const thread = db.get<Row>('SELECT * FROM support_threads WHERE id = ?', [threadId]);
  if (!thread) throw new ApiError(404, 'Conversation not found');
  if (role !== 'admin' && thread.user_id !== viewerId) throw new ApiError(403, 'Not your conversation', 'forbidden');
  const messages = db.all<Row>('SELECT * FROM support_messages WHERE thread_id = ? ORDER BY created_at', [threadId]);
  const now = db.now();
  if (role === 'admin' && thread.unread_admin > 0) {
    db.run('UPDATE support_threads SET unread_admin = 0 WHERE id = ?', [threadId]);
    db.run(`UPDATE support_messages SET read_at = ? WHERE thread_id = ? AND sender_role = 'user' AND read_at IS NULL`, [now, threadId]);
  }
  if (role === 'user' && thread.unread_user > 0) {
    db.run('UPDATE support_threads SET unread_user = 0 WHERE id = ?', [threadId]);
    db.run(`UPDATE support_messages SET read_at = ? WHERE thread_id = ? AND sender_role = 'admin' AND read_at IS NULL`, [now, threadId]);
  }
  return {
    ...serializeThread({ ...thread, unread_admin: role === 'admin' ? 0 : thread.unread_admin, unread_user: role === 'user' ? 0 : thread.unread_user }),
    messages: messages.map((message) => ({
      id: message.id,
      senderRole: message.sender_role,
      body: message.body,
      createdAt: message.created_at,
      readAt: message.read_at,
    })),
  };
}

export function replyToThread(
  db: Db,
  threadId: string,
  senderId: string,
  role: 'user' | 'admin',
  body: string,
) {
  const text = String(body ?? '').trim();
  if (text.length < 1) throw new ApiError(400, 'Write a message first');
  const thread = db.get<Row>('SELECT * FROM support_threads WHERE id = ?', [threadId]);
  if (!thread) throw new ApiError(404, 'Conversation not found');
  if (role === 'user' && thread.user_id !== senderId) throw new ApiError(403, 'Not your conversation', 'forbidden');
  if (thread.status === 'closed') throw new ApiError(409, 'This conversation is closed. Start a new request.', 'thread_closed');

  return db.tx(() => {
    const now = db.now();
    const messageId = id('msg');
    db.run(`INSERT INTO support_messages (id, thread_id, sender_id, sender_role, body, created_at) VALUES (?, ?, ?, ?, ?, ?)`, [
      messageId,
      threadId,
      senderId,
      role,
      text,
      now,
    ]);
    if (role === 'user') {
      db.run(`UPDATE support_threads SET unread_admin = unread_admin + 1, status = 'open', last_message_at = ? WHERE id = ?`, [now, threadId]);
    } else {
      db.run(`UPDATE support_threads SET unread_user = unread_user + 1, status = 'waiting', last_message_at = ? WHERE id = ?`, [now, threadId]);
      notify(db, {
        userId: thread.user_id,
        kind: 'support_reply',
        title: 'Support replied',
        body: text.length > 140 ? `${text.slice(0, 140)}…` : text,
        link: '/support',
        dedupeKey: `support-reply:${messageId}`,
      });
    }
    return { messageId, thread: db.get<Row>('SELECT * FROM support_threads WHERE id = ?', [threadId])! };
  });
}

export function setThreadStatus(db: Db, threadId: string, status: 'open' | 'waiting' | 'closed') {
  db.run('UPDATE support_threads SET status = ? WHERE id = ?', [status, threadId]);
}

export function unreadSupportForAdmin(db: Db): number {
  return db.get<{ count: number }>('SELECT COUNT(*) AS count FROM support_threads WHERE unread_admin > 0')!.count;
}
