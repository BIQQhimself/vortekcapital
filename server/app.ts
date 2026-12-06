import express from 'express';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb, setDb, type Db } from './lib/db.ts';
import { authMiddleware } from './lib/auth.ts';
import { errorHandler } from './lib/http.ts';
import userRoutes from './routes/user.ts';
import moneyRoutes from './routes/money.ts';
import tradingRoutes from './routes/trading.ts';
import adminRoutes from './routes/admin.ts';
import { seed } from './lib/seed.ts';
import { expireStaleDeposits } from './lib/deposits.ts';
import { settleDueTrades } from './lib/trading.ts';
import { runPlanEngine } from './lib/plans.ts';
import { refreshCryptoQuotes } from './lib/market.ts';
import { ingestChainEvent } from './lib/deposits.ts';
import { assertRealMoneyAllowed, platformMode } from './lib/real-money.ts';

const here = dirname(fileURLToPath(import.meta.url));
export const repoRoot = resolve(here, '..');

export function createApp(db: Db) {
  setDb(db);
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Cookie sessions are SameSite=Lax; reject cross-site writes as a second layer.
  app.use((req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const origin = req.get('origin');
      if (origin) {
        try {
          const originHost = new URL(origin).host;
          if (originHost !== req.get('host')) {
            res.status(403).json({ error: 'Cross-site request blocked', code: 'csrf' });
            return;
          }
        } catch {
          res.status(403).json({ error: 'Invalid origin', code: 'csrf' });
          return;
        }
      }
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'vortek-capital', time: new Date().toISOString(), mode: platformMode(), simulated: platformMode() !== 'real' });
  });

  app.use('/api', authMiddleware(db));
  app.use('/api', userRoutes);
  app.use('/api', moneyRoutes);
  app.use('/api', tradingRoutes);
  app.use('/api/admin', adminRoutes);

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found', code: 'not_found' }));

  const dist = resolve(repoRoot, 'dist');
  if (existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => res.sendFile(resolve(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}

export function startBackgroundJobs(db: Db) {
  let stopped = false;
  const timers: NodeJS.Timeout[] = [];

  const every = (ms: number, fn: () => void) => {
    timers.push(
      setInterval(() => {
        if (stopped) return;
        try {
          fn();
        } catch (error) {
          console.error('[jobs]', error);
        }
      }, ms),
    );
  };

  void refreshCryptoQuotes(db);
  every(25_000, () => void refreshCryptoQuotes(db));
  every(1_000, () => {
    settleDueTrades(db);
  });
  every(10_000, () => {
    expireStaleDeposits(db);
    runPlanEngine(db);
  });
  every(8_000, () => {
    if (!db.getSetting('simulate_autopay', false)) return;
    const deposit = db.get<any>(
      `SELECT * FROM deposits WHERE status = 'awaiting_payment' AND created_at < ? ORDER BY created_at LIMIT 1`,
      [db.now() - 8_000],
    );
    if (!deposit) return;
    const amount = deposit.asset === 'BTC' ? '0.0026' : deposit.asset === 'ETH' ? '0.08' : deposit.asset === 'SOL' ? '1.4' : '250';
    ingestChainEvent(db, {
      network: deposit.network,
      asset: deposit.asset,
      txHash: `auto${Math.random().toString(16).slice(2)}`,
      toAddress: deposit.address,
      fromAddress: 'TESTNET-AUTOPAY',
      amount,
      note: 'Auto-generated testnet payment (staging simulator)',
    });
  });

  return () => {
    stopped = true;
    for (const timer of timers) clearInterval(timer);
  };
}

export function bootstrap(file?: string) {
  assertRealMoneyAllowed();
  const db = createDb(file);
  seed(db);
  const app = createApp(db);
  return { db, app };
}
