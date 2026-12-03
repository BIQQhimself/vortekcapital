import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { Db, Row } from './db.ts';
import { randomToken } from './db.ts';
import { ApiError } from './ledger.ts';

export const SESSION_COOKIE = 'vortek_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;

export function hashPassword(password: string, salt = randomBytes(16).toString('hex')) {
  const hash = scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) return {};
  return Object.fromEntries(
    header.split(';').map((part) => {
      const index = part.indexOf('=');
      const key = index === -1 ? part : part.slice(0, index);
      return [key.trim(), decodeURIComponent(index === -1 ? '' : part.slice(index + 1).trim())];
    }),
  );
}

export function createSession(db: Db, userId: string, req: Request): string {
  const token = randomToken(32);
  db.run(
    'INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at, last_seen_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [randomToken(12), userId, sha256(token), Date.now(), Date.now() + SESSION_TTL_MS, Date.now(), req.ip ?? null, req.get('user-agent') ?? null],
  );
  return token;
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}

export type AuthUser = Row & { id: string; role: 'user' | 'admin'; email: string; full_name: string };

export function readSession(db: Db, req: Request): AuthUser | null {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (!token) return null;
  const session = db.get<Row>(
    `SELECT s.id AS session_id, s.expires_at, u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`,
    [sha256(token)],
  );
  if (!session) return null;
  if (session.expires_at < Date.now()) {
    db.run('DELETE FROM sessions WHERE id = ?', [session.session_id]);
    return null;
  }
  if (session.status !== 'active') return null;
  db.run('UPDATE sessions SET last_seen_at = ? WHERE id = ?', [Date.now(), session.session_id]);
  delete session.session_id;
  return session as AuthUser;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      db?: Db;
    }
  }
}

export function authMiddleware(db: Db) {
  return (req: Request, _res: Response, next: NextFunction) => {
    req.db = db;
    req.user = readSession(db, req) ?? undefined;
    next();
  };
}

export function requireAuth(req: Request): AuthUser {
  if (!req.user) throw new ApiError(401, 'Sign in to continue', 'unauthorized');
  return req.user;
}

export function requireAdmin(req: Request): AuthUser {
  const user = requireAuth(req);
  if (user.role !== 'admin') throw new ApiError(403, 'Super Admin access required', 'forbidden');
  return user;
}

export const SECURITY_CHECK_TTL_MS = 1000 * 60 * 10;

/** Sensitive admin actions require a password confirmation within the last 10 minutes. */
export function requireFreshSecurityCheck(req: Request, db: Db) {
  const admin = requireAdmin(req);
  const check = db.get<Row>(
    'SELECT * FROM security_checks WHERE user_id = ? AND expires_at > ? ORDER BY verified_at DESC LIMIT 1',
    [admin.id, Date.now()],
  );
  if (!check) {
    throw new ApiError(428, 'Confirm your password to continue. This security check lasts 10 minutes.', 'security_check_required');
  }
  return admin;
}

export function recordSecurityCheck(db: Db, userId: string) {
  const now = Date.now();
  db.run('DELETE FROM security_checks WHERE user_id = ? AND expires_at <= ?', [userId, now]);
  db.run('INSERT INTO security_checks (id, user_id, verified_at, expires_at) VALUES (?, ?, ?, ?)', [
    randomToken(8),
    userId,
    now,
    now + SECURITY_CHECK_TTL_MS,
  ]);
  return new Date(now + SECURITY_CHECK_TTL_MS).toISOString();
}

export function securityCheckExpiry(db: Db, userId: string): string | null {
  const row = db.get<Row>('SELECT expires_at FROM security_checks WHERE user_id = ? AND expires_at > ? ORDER BY verified_at DESC LIMIT 1', [
    userId,
    Date.now(),
  ]);
  return row ? new Date(row.expires_at).toISOString() : null;
}

/** Simple in-memory sliding window limiter for auth-sensitive endpoints. */
const buckets = new Map<string, number[]>();
export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((time) => now - time < windowMs);
  if (hits.length >= limit) throw new ApiError(429, 'Too many attempts. Try again in a few minutes.', 'rate_limited');
  hits.push(now);
  buckets.set(key, hits);
}

export function clearRateLimit(key: string) {
  buckets.delete(key);
}

export function resetRateLimits() {
  buckets.clear();
}
