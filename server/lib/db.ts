import { DatabaseSync } from 'node:sqlite';
import { randomUUID, randomBytes } from 'node:crypto';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

export type Row = Record<string, any>;

export function id(prefix = ''): string {
  return prefix ? `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 24)}` : randomUUID();
}

export function createDb(file = process.env.DATABASE_FILE || resolve(here, '../data/vortek.sqlite')) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec(readFileSync(resolve(here, '../db/schema.sql'), 'utf8'));
  const quoteColumns = db.prepare('PRAGMA table_info(quotes)').all() as { name: string }[];
  if (!quoteColumns.some((column) => column.name === 'change_24h_pct')) {
    db.exec('ALTER TABLE quotes ADD COLUMN change_24h_pct REAL');
  }

  let inTx = false;

  const api = {
    raw: db,
    all<T = Row>(sql: string, params: any[] = []): T[] {
      return db.prepare(sql).all(...params) as T[];
    },
    get<T = Row>(sql: string, params: any[] = []): T | undefined {
      return db.prepare(sql).get(...params) as T | undefined;
    },
    run(sql: string, params: any[] = []) {
      return db.prepare(sql).run(...params);
    },
    /** Write transaction. Nested calls reuse the outer transaction. */
    tx<T>(fn: () => T): T {
      if (inTx) return fn();
      db.exec('BEGIN IMMEDIATE');
      inTx = true;
      try {
        const result = fn();
        db.exec('COMMIT');
        return result;
      } catch (error) {
        try {
          db.exec('ROLLBACK');
        } catch {
          /* rollback after failed commit is a no-op */
        }
        throw error;
      } finally {
        inTx = false;
      }
    },
    getSetting(key: string, fallback: any = null): any {
      const row = api.get<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
      if (!row) return fallback;
      try {
        return JSON.parse(row.value);
      } catch {
        return row.value;
      }
    },
    setSetting(key: string, value: unknown, actorId: string | null = null) {
      api.run(
        `INSERT INTO settings (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
        [key, JSON.stringify(value), actorId, api.now()],
      );
    },
    /** Application clock. Test clock offset is added so staging can fast-forward maturity. */
    now(): number {
      const offset = Number(api.getSetting('clock_offset_ms', 0)) || 0;
      return Date.now() + offset;
    },
    close() {
      db.close();
    },
  };
  return api;
}

export type Db = ReturnType<typeof createDb>;

let singleton: Db | null = null;

export function getDb(): Db {
  if (!singleton) singleton = createDb();
  return singleton;
}

export function setDb(db: Db) {
  singleton = db;
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export const ISO = (ms: number | null | undefined) => (ms ? new Date(ms).toISOString() : null);
