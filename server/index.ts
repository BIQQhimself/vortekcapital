import { bootstrap, startBackgroundJobs } from './app.ts';

const port = Number(process.env.PORT || 12001);
const { db, app } = bootstrap();

const server = app.listen(port, () => {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@vortek.test';
  console.log(`[vortek] API listening on http://localhost:${port}`);
  console.log(`[vortek] staging super admin: ${adminEmail}`);
  console.log('[vortek] simulated balances only — no mainnet funds, payouts or live trades');
});

const stopJobs = startBackgroundJobs(db);

function shutdown() {
  stopJobs();
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
