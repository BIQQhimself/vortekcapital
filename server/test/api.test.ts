import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { createDb, type Db } from '../lib/db.ts';
import { createApp } from '../app.ts';
import { seed } from '../lib/seed.ts';
import { planMinimumCents } from '../lib/money.ts';
import { replayPrice, REPLAY_BASE } from '../lib/market.ts';
import { assertRealMoneyAllowed, readinessReport } from '../lib/real-money.ts';

let db: Db;
let server: any;
let base = '';
const ADMIN = { email: 'admin@vortek.test', password: 'VortekAdmin!2026' };

type Client = {
  cookie: string;
  req: (method: string, path: string, body?: unknown) => Promise<{ status: number; data: any }>;
};

function makeClient(): Client {
  let cookie = '';
  return {
    get cookie() {
      return cookie;
    },
    set cookie(value: string) {
      cookie = value;
    },
    async req(method: string, path: string, body?: unknown) {
      const response = await fetch(`${base}${path}`, {
        method,
        headers: {
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...(cookie ? { cookie } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      for (const raw of response.headers.getSetCookie()) {
        const pair = raw.split(';')[0];
        if (pair.startsWith('vortek_session=')) cookie = pair;
      }
      const text = await response.text();
      let data: any = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = { raw: text };
      }
      return { status: response.status, data };
    },
  };
}

async function login(email: string, password: string) {
  const client = makeClient();
  const result = await client.req('POST', '/api/auth/login', { email, password });
  assert.equal(result.status, 200, `login failed for ${email}: ${JSON.stringify(result.data)}`);
  return client;
}

let adminSession: Client | null = null;
async function adminClient() {
  if (adminSession) return adminSession;
  const client = await login(ADMIN.email, ADMIN.password);
  const check = await client.req('POST', '/api/auth/security-check', { password: ADMIN.password });
  assert.equal(check.status, 200);
  adminSession = client;
  return client;
}

async function registerUser(email: string, name: string) {
  const client = makeClient();
  const result = await client.req('POST', '/api/auth/register', { email, password: 'StrongPass!2026', fullName: name });
  assert.equal(result.status, 201, JSON.stringify(result.data));
  return { client, user: result.data.user };
}

function seedQuote(symbol: string, price: number, ageMs = 0) {
  const now = db.now();
  db.run(
    `INSERT INTO quotes (id, symbol, price_usd, source, is_simulated, fetched_at, expires_at) VALUES (?, ?, ?, 'CoinGecko (test fixture)', 0, ?, ?)`,
    [`q_${Math.random().toString(36).slice(2)}`, symbol, price.toFixed(8), now - ageMs, now + 60_000],
  );
}

before(async () => {
  db = createDb(':memory:');
  seed(db);
  seedQuote('BTC', 60_000);
  seedQuote('ETH', 3_000);
  seedQuote('SOL', 150);
  const app = createApp(db);
  server = app.listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  server.close();
  db.close();
});

test('health flags simulated environment', async () => {
  const client = makeClient();
  const health = await client.req('GET', '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.simulated, true);
  assert.equal(health.data.mode, 'demo');
});

test('real-money mode stays blocked until licensed adapters exist', () => {
  const previous = process.env.REAL_MONEY_ENABLED;
  delete process.env.REAL_MONEY_ENABLED;
  try {
    const demo = readinessReport();
    assert.equal(demo.requested, false);
    assert.equal(demo.ready, false);
    assert.equal(demo.mode, 'demo');
    assert.ok(demo.checks.some((check) => check.key === 'implementation' && !check.ok));

    process.env.REAL_MONEY_ENABLED = 'true';
    assert.equal(readinessReport().requested, true);
    assert.throws(() => assertRealMoneyAllowed(), /not supported by this build/);
  } finally {
    if (previous === undefined) delete process.env.REAL_MONEY_ENABLED;
    else process.env.REAL_MONEY_ENABLED = previous;
  }
});

test('admin readiness reports demo mode and blockers', async () => {
  const admin = await adminClient();
  const result = await admin.req('GET', '/api/admin/readiness');
  assert.equal(result.status, 200);
  assert.equal(result.data.mode, 'demo');
  assert.equal(result.data.ready, false);
  assert.ok(result.data.checks.some((check: any) => check.key === 'implementation' && !check.ok));
});

test('production refuses to start without a strong admin password', () => {
  const previousEnv = process.env.NODE_ENV;
  const previousPassword = process.env.ADMIN_PASSWORD;
  process.env.NODE_ENV = 'production';
  delete process.env.ADMIN_PASSWORD;
  const prodDb = createDb(':memory:');
  try {
    assert.throws(() => seed(prodDb), /ADMIN_PASSWORD/);
  } finally {
    prodDb.close();
    process.env.NODE_ENV = previousEnv;
    if (previousPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previousPassword;
  }
});

test('registration is open and validates input', async () => {
  const client = makeClient();
  const invalidEmail = await client.req('POST', '/api/auth/register', {
    email: 'not-an-email',
    password: 'StrongPass!2026',
    fullName: 'No Email',
  });
  assert.equal(invalidEmail.status, 400);

  const shortPassword = await client.req('POST', '/api/auth/register', {
    email: 'short@vortek.test',
    password: 'short',
    fullName: 'Short Password',
  });
  assert.equal(shortPassword.status, 400);

  const { user } = await registerUser('alice@vortek.test', 'Alice Member');
  assert.equal(user.email, 'alice@vortek.test');
  assert.equal(user.availableUsd, 0);

  const duplicate = await makeClient().req('POST', '/api/auth/register', {
    email: 'alice@vortek.test',
    password: 'StrongPass!2026',
    fullName: 'Alice Two',
  });
  assert.equal(duplicate.status, 409);
});

test('sign-in rejects bad passwords and keeps sessions per user', async () => {
  const bad = await makeClient().req('POST', '/api/auth/login', { email: 'alice@vortek.test', password: 'wrong' });
  assert.equal(bad.status, 401);

  const alice = await login('alice@vortek.test', 'StrongPass!2026');
  const me = await alice.req('GET', '/api/auth/me');
  assert.equal(me.data.user.email, 'alice@vortek.test');

  const anonymous = await makeClient().req('GET', '/api/dashboard');
  assert.equal(anonymous.status, 401);
});

test('deposit gets a unique address, locks USD at first verification and credits once', async () => {
  const tester = await login('tester@vortek.test', 'VortekTester!2026');
  const admin = await adminClient();

  const first = await tester.req('POST', '/api/deposits', { asset: 'BTC', network: 'btc-testnet' });
  const second = await tester.req('POST', '/api/deposits', { asset: 'BTC', network: 'btc-testnet' });
  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  assert.notEqual(first.data.deposit.address, second.data.deposit.address, 'each request must get its own address');

  const before = (await tester.req('GET', '/api/balance')).data.availableUsd;

  const paid = await tester.req('POST', `/api/deposits/${first.data.deposit.id}/simulate-payment`, { amountCrypto: '0.01' });
  assert.equal(paid.status, 201);
  assert.equal(paid.data.deposit.status, 'pending', 'matched deposits are Pending');
  assert.equal(paid.data.deposit.amountUsd, 600);
  assert.equal(paid.data.deposit.quote.price, 60000);

  const afterPending = (await tester.req('GET', '/api/balance')).data.availableUsd;
  assert.equal(afterPending, before, 'pending deposits stay out of available funds');

  const approved = await admin.req('POST', `/api/admin/deposits/${first.data.deposit.id}/approve`, {});
  assert.equal(approved.status, 200, JSON.stringify(approved.data));
  assert.equal(approved.data.deposit.status, 'approved');

  const afterApprove = (await tester.req('GET', '/api/balance')).data.availableUsd;
  assert.equal(afterApprove, before + 600);

  const duplicate = await admin.req('POST', `/api/admin/deposits/${first.data.deposit.id}/approve`, {});
  assert.equal(duplicate.status, 409);
  assert.equal((await tester.req('GET', '/api/balance')).data.availableUsd, before + 600, 'retry must not double credit');

  const outbox = await admin.req('GET', '/api/admin/outbox');
  const depositEmails = outbox.data.emails.filter((email: any) => email.kind === 'deposit_confirmed' && email.subject.includes('deposit'));
  assert.equal(depositEmails.length, 1, 'one demo email per approved deposit');
});

test('duplicate chain events and wrong network or asset land in the exception queue', async () => {
  const tester = await login('tester@vortek.test', 'VortekTester!2026');
  const admin = await adminClient();
  const created = await tester.req('POST', '/api/deposits', { asset: 'BTC', network: 'btc-testnet' });
  const deposit = created.data.deposit;
  const txHash = `0xdup${Date.now()}`;

  const first = await admin.req('POST', '/api/admin/chain/events', {
    network: 'btc-testnet',
    asset: 'BTC',
    txHash,
    toAddress: deposit.address,
    amount: '0.002',
  });
  assert.equal(first.status, 201);
  assert.equal(first.data.deposit.status, 'pending');

  const replay = await admin.req('POST', '/api/admin/chain/events', {
    network: 'btc-testnet',
    asset: 'BTC',
    txHash,
    toAddress: deposit.address,
    amount: '0.002',
  });
  assert.equal(replay.data.duplicate, true);
  const rows = db.all('SELECT * FROM chain_events WHERE tx_hash = ?', [txHash]);
  assert.equal(rows.length, 1);

  const wrongNetwork = await admin.req('POST', '/api/admin/chain/events', {
    network: 'tron-nile',
    asset: 'USDT',
    txHash: `0xwn${Date.now()}`,
    toAddress: deposit.address,
    amount: '10',
  });
  assert.equal(wrongNetwork.data.exception, 'wrong_network');

  const wrongAsset = await admin.req('POST', '/api/admin/chain/events', {
    network: 'btc-testnet',
    asset: 'USDT',
    txHash: `0xwa${Date.now()}`,
    toAddress: deposit.address,
    amount: '10',
  });
  assert.equal(wrongAsset.data.exception, 'wrong_asset');

  const unknown = await admin.req('POST', '/api/admin/chain/events', {
    network: 'solana-devnet',
    asset: 'SOL',
    txHash: `0xun${Date.now()}`,
    toAddress: '9xQeWvG816bUx9EPa2r5rZ8p1wXy7vV6uYh3sKd4mNpQ',
    amount: '1',
  });
  assert.equal(unknown.data.exception, 'unknown_address');

  const exceptions = await admin.req('GET', '/api/admin/deposit-exceptions');
  assert.ok(exceptions.data.exceptions.length >= 3);
  assert.equal((await tester.req('GET', '/api/balance')).data.availableUsd >= 0, true);
});

test('missing quote holds the deposit for review instead of inventing a rate', async () => {
  const tester = await login('tester@vortek.test', 'VortekTester!2026');
  const admin = await adminClient();
  const sol = await tester.req('POST', '/api/deposits', { asset: 'SOL', network: 'solana-devnet' });
  assert.equal(sol.status, 201);
  db.run('DELETE FROM quotes WHERE symbol = ?', ['SOL']);

  const paid = await tester.req('POST', `/api/deposits/${sol.data.deposit.id}/simulate-payment`, { amountCrypto: '2' });
  assert.equal(paid.status, 201);
  assert.equal(paid.data.deposit.status, 'review');
  assert.equal(paid.data.deposit.amountUsd, null, 'no invented USD value');
  assert.ok(paid.data.deposit.reviewReason);

  const approve = await admin.req('POST', `/api/admin/deposits/${sol.data.deposit.id}/approve`, {});
  assert.equal(approve.status, 409, 'review deposits cannot be approved without a locked quote');

  seedQuote('SOL', 150);
  const repriced = await admin.req('POST', `/api/admin/deposits/${sol.data.deposit.id}/reprice`, {});
  assert.equal(repriced.status, 200);
  assert.equal(repriced.data.deposit.status, 'pending');
  assert.equal(repriced.data.deposit.amountUsd, 300);
});

test('a tester cannot read another tester’s records or call admin endpoints', async () => {
  const tester = await login('tester@vortek.test', 'VortekTester!2026');
  const alice = await login('alice@vortek.test', 'StrongPass!2026');

  const mine = await tester.req('GET', '/api/deposits');
  const depositId = mine.data.deposits[0].id;

  const foreign = await alice.req('GET', `/api/deposits/${depositId}`);
  assert.equal(foreign.status, 404);

  const adminCall = await alice.req('GET', '/api/admin/overview');
  assert.equal(adminCall.status, 403);

  const adjust = await alice.req('POST', `/api/admin/users/${mine.data.deposits[0].userId ?? 'x'}/adjust`, { amountUsd: 100, reason: 'hack' });
  assert.ok([403, 404].includes(adjust.status));
});

test('withdrawals reserve once, separate approval from payout and release on decline', async () => {
  const admin = await adminClient();
  const { client: bob } = await registerUser('bob@vortek.test', 'Bob Member');
  const bobId = (await bob.req('GET', '/api/auth/me')).data.user.id;
  await admin.req('POST', `/api/admin/users/${bobId}/adjust`, { amountUsd: 500, reason: 'Demo credits for withdrawal flow' });
  assert.equal((await bob.req('GET', '/api/balance')).data.availableUsd, 500);

  const pinWrongPassword = await bob.req('POST', '/api/auth/pin', { pin: '112233', password: 'wrong-password' });
  assert.equal(pinWrongPassword.status, 403);
  const pin = await bob.req('POST', '/api/auth/pin', { pin: '112233', password: 'StrongPass!2026' });
  assert.equal(pin.status, 200);

  const address = 'TeASXBQrjhtMqYx51x2oybRtmXvhNh4fmJ';
  const badPin = await bob.req('POST', '/api/withdrawals', { amountUsd: 100, destination: address, pin: '999999' });
  assert.equal(badPin.status, 403);

  const request = await bob.req('POST', '/api/withdrawals', { amountUsd: 100, destination: address, pin: '112233' });
  assert.equal(request.status, 201, JSON.stringify(request.data));
  assert.equal(request.data.withdrawal.netUsd, 99);

  const reserved = await bob.req('GET', '/api/balance');
  assert.equal(reserved.data.availableUsd, 400);
  assert.equal(reserved.data.reservedUsd, 100);

  const second = await bob.req('POST', '/api/withdrawals', { amountUsd: 100, destination: address, pin: '112233' });
  assert.equal(second.status, 201);
  const twice = await bob.req('GET', '/api/balance');
  assert.equal(twice.data.availableUsd, 300);
  assert.equal(twice.data.reservedUsd, 200);

  const declined = await admin.req('POST', `/api/admin/withdrawals/${second.data.withdrawal.id}/decline`, { reason: 'Duplicate demo request' });
  assert.equal(declined.status, 200);
  const released = await bob.req('GET', '/api/balance');
  assert.equal(released.data.availableUsd, 400);
  assert.equal(released.data.reservedUsd, 100);

  const approved = await admin.req('POST', `/api/admin/withdrawals/${request.data.withdrawal.id}/approve`, {});
  assert.equal(approved.status, 200);
  const afterApprove = await bob.req('GET', '/api/balance');
  assert.equal(afterApprove.data.reservedUsd, 100, 'approval does not move money');

  const earlyPayout = await admin.req('POST', `/api/admin/withdrawals/${request.data.withdrawal.id}/payout`, { txHash: 'TESTNET-TX-1' });
  assert.equal(earlyPayout.status, 200);
  const afterPayout = await bob.req('GET', '/api/balance');
  assert.equal(afterPayout.data.reservedUsd, 0);
  assert.equal(afterPayout.data.availableUsd, 400);

  const payoutAgain = await admin.req('POST', `/api/admin/withdrawals/${request.data.withdrawal.id}/payout`, { txHash: 'TESTNET-TX-1' });
  assert.equal(payoutAgain.status, 409);
  assert.equal((await bob.req('GET', '/api/balance')).data.reservedUsd, 0);
});

test('PIN attempts lock after five failures', async () => {
  const { client } = await registerUser('carol@vortek.test', 'Carol Member');
  await client.req('POST', '/api/auth/pin', { pin: '445566', password: 'StrongPass!2026' });
  const address = 'TeASXBQrjhtMqYx51x2oybRtmXvhNh4fmJ';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const result = await client.req('POST', '/api/withdrawals', { amountUsd: 50, destination: address, pin: '000000' });
    assert.equal(result.status, 403);
  }
  const locked = await client.req('POST', '/api/withdrawals', { amountUsd: 50, destination: address, pin: '445566' });
  assert.equal(locked.status, 429);
  const status = await client.req('GET', '/api/withdrawals/options');
  assert.ok(status.data.pin.lockedUntil > Date.now());
});

test('vouchers are single use and credit exactly once', async () => {
  const admin = await adminClient();
  const { client } = await registerUser('dave@vortek.test', 'Dave Member');
  const created = await admin.req('POST', '/api/admin/vouchers', { amountUsd: 250, code: 'VORTEK-DAVE-250', expiresInDays: 7 });
  assert.equal(created.status, 201);

  const redeem = await client.req('POST', '/api/vouchers/redeem', { code: 'VORTEK-DAVE-250' });
  assert.equal(redeem.status, 200);
  assert.equal((await client.req('GET', '/api/balance')).data.availableUsd, 250);

  const again = await client.req('POST', '/api/vouchers/redeem', { code: 'VORTEK-DAVE-250' });
  assert.equal(again.status, 409);
  assert.equal((await client.req('GET', '/api/balance')).data.availableUsd, 250);

  const other = await registerUser('erin@vortek.test', 'Erin Member');
  const exhausted = await other.client.req('POST', '/api/vouchers/redeem', { code: 'VORTEK-DAVE-250' });
  assert.equal(exhausted.status, 409);
});

test('balance adjustments need a fresh check, a reason and never go negative', async () => {
  const admin = await adminClient();
  const { client } = await registerUser('frank@vortek.test', 'Frank Member');
  const userId = (await client.req('GET', '/api/auth/me')).data.user.id;

  const noReason = await admin.req('POST', `/api/admin/users/${userId}/adjust`, { amountUsd: 100, reason: '' });
  assert.equal(noReason.status, 400);

  const credit = await admin.req('POST', `/api/admin/users/${userId}/adjust`, { amountUsd: 100, reason: 'Manual demo credit' });
  assert.equal(credit.status, 200);
  assert.equal(credit.data.user.availableUsd, 100);

  const debit = await admin.req('POST', `/api/admin/users/${userId}/adjust`, { amountUsd: -40, reason: 'Correcting demo credit' });
  assert.equal(debit.status, 200);
  assert.equal(debit.data.user.availableUsd, 60);

  const overdraw = await admin.req('POST', `/api/admin/users/${userId}/adjust`, { amountUsd: -100, reason: 'Overdraw attempt' });
  assert.equal(overdraw.status, 409);
  assert.equal((await client.req('GET', '/api/balance')).data.availableUsd, 60);

  const detail = await admin.req('GET', `/api/admin/users/${userId}`);
  assert.ok(detail.data.user.adjustments.length >= 2);
  assert.ok(detail.data.user.ledger.some((entry: any) => entry.kind === 'admin_adjustment'));

  db.run('DELETE FROM security_checks');
  const noCheck = await admin.req('POST', `/api/admin/users/${userId}/adjust`, { amountUsd: 10, reason: 'No security check' });
  assert.equal(noCheck.status, 428);
  const restored = await admin.req('POST', '/api/auth/security-check', { password: ADMIN.password });
  assert.equal(restored.status, 200);
});

test('binary trading rejects 5s expiries off the replay feed and settles server-side once', async () => {
  const tester = await login('tester@vortek.test', 'VortekTester!2026');

  const tooFast = await tester.req('POST', '/api/trades', { symbol: 'BTC', direction: 'up', stakeUsd: 10, durationSeconds: 5 });
  assert.equal(tooFast.status, 400);

  db.run(`DELETE FROM quotes WHERE symbol = 'ETH'`);
  seedQuote('ETH', 3_000, 120_000);
  const staleTrade = await tester.req('POST', '/api/trades', { symbol: 'ETH', direction: 'up', stakeUsd: 10, durationSeconds: 60 });
  assert.equal(staleTrade.status, 409);
  seedQuote('ETH', 3_000);

  const replay = await tester.req('POST', '/api/trades', { symbol: 'BTC-R', direction: 'up', stakeUsd: 20, durationSeconds: 5 });
  assert.equal(replay.status, 201);
  assert.equal(replay.data.trade.payoutUsd, 37);

  const before = (await tester.req('GET', '/api/balance')).data.availableUsd;
  const entry = replay.data.trade.entryPrice;
  const expiryPrice = replayPrice('BTC-R', replay.data.trade.expiresAt, REPLAY_BASE['BTC-R']);
  const shouldWin = expiryPrice > entry;

  db.setSetting('clock_offset_ms', 10_000);
  const settled = await tester.req('GET', `/api/trades/${replay.data.trade.id}`);
  assert.ok(['won', 'lost', 'void'].includes(settled.data.trade.status), 'trade settles after expiry');
  assert.equal(settled.data.trade.status, shouldWin ? 'won' : 'lost');
  const after = (await tester.req('GET', '/api/balance')).data.availableUsd;
  assert.equal(after, shouldWin ? before + 37 : before, 'payout only on a win');

  await tester.req('GET', `/api/trades/${replay.data.trade.id}`);
  assert.equal((await tester.req('GET', '/api/balance')).data.availableUsd, after, 're-settling does not pay twice');
  db.setSetting('clock_offset_ms', 0);
});

test('unverifiable expiry voids the trade and refunds the stake once', async () => {
  const tester = await login('tester@vortek.test', 'VortekTester!2026');
  seedQuote('BTC', 60_000);
  const trade = await tester.req('POST', '/api/trades', { symbol: 'BTC', direction: 'up', stakeUsd: 15, durationSeconds: 60 });
  assert.equal(trade.status, 201, JSON.stringify(trade.data));
  const before = (await tester.req('GET', '/api/balance')).data.availableUsd;

  db.run(`DELETE FROM quotes WHERE symbol = 'BTC'`);
  db.setSetting('clock_offset_ms', 61_000);
  const paused = await tester.req('GET', `/api/trades/${trade.data.trade.id}`);
  assert.equal(paused.data.trade.status, 'paused');
  assert.equal((await tester.req('GET', '/api/balance')).data.availableUsd, before);

  db.setSetting('clock_offset_ms', 130_000);
  const voided = await tester.req('GET', `/api/trades/${trade.data.trade.id}`);
  assert.equal(voided.data.trade.status, 'void');
  assert.equal((await tester.req('GET', '/api/balance')).data.availableUsd, before + 15);

  await tester.req('GET', `/api/trades/${trade.data.trade.id}`);
  assert.equal((await tester.req('GET', '/api/balance')).data.availableUsd, before + 15);
  db.setSetting('clock_offset_ms', 0);
  seedQuote('BTC', 60_000);
});

test('plan ladder starts at 500 and grows 11.9% per plan', async () => {
  const tester = await login('tester@vortek.test', 'VortekTester!2026');
  const plans = await tester.req('GET', '/api/plans');
  assert.equal(plans.data.plans.length, 17);
  assert.equal(plans.data.plans[0].minUsd, 500);
  assert.equal(plans.data.plans[0].minUsd, planMinimumCents(1) / 100);
  assert.equal(plans.data.plans[1].minUsd, 559.5);
  assert.equal(plans.data.plans[16].minUsd, 3021.7);
  for (let index = 1; index < plans.data.plans.length; index += 1) {
    const previous = plans.data.plans[index - 1].minUsd;
    const current = plans.data.plans[index].minUsd;
    assert.ok(Math.abs(current / previous - 1.119) < 0.002, 'each plan minimum grows about 11.9%');
  }
  const themes = new Set(plans.data.plans.map((plan: any) => plan.theme));
  for (const theme of ['AI', 'Stocks', 'Crypto', 'Technology', 'Commodities', 'Individual companies', 'Forex']) {
    assert.ok(themes.has(theme), `missing theme ${theme}`);
  }
});

test('plan opening below minimum is rejected and maturity releases principal once', async () => {
  const tester = await login('tester@vortek.test', 'VortekTester!2026');
  const below = await tester.req('POST', '/api/plans/2/open', { amountUsd: 500 });
  assert.equal(below.status, 400);

  const opened = await tester.req('POST', '/api/plans/2/open', { amountUsd: 559.5 });
  assert.equal(opened.status, 201);
  const startBalance = (await tester.req('GET', '/api/balance')).data;
  assert.equal(startBalance.reservedUsd, 559.5);

  db.setSetting('clock_offset_ms', 31 * 86_400_000);
  const positions = await tester.req('GET', '/api/positions');
  const position = positions.data.positions.find((entry: any) => entry.id === opened.data.position.id);
  assert.equal(position.status, 'matured');
  assert.equal(position.performance.length, 30);
  assert.ok(position.performance.some((entry: any) => entry.pnlUsd < 0), 'scenario shows losses too');

  const balance = (await tester.req('GET', '/api/balance')).data;
  assert.equal(balance.reservedUsd, startBalance.reservedUsd - 559.5);
  assert.equal(balance.availableUsd, startBalance.availableUsd + 559.5 + position.creditedGainsUsd);

  const admin = await adminClient();
  const rerun = await admin.req('POST', '/api/admin/plans/run', {});
  assert.equal(rerun.status, 200);
  const after = (await tester.req('GET', '/api/balance')).data;
  assert.equal(after.availableUsd, balance.availableUsd, 're-running the engine must not pay twice');
  assert.equal(after.reservedUsd, balance.reservedUsd);
  db.setSetting('clock_offset_ms', 0);
});

test('support threads notify the right side and stay isolated per user', async () => {
  const alice = await login('alice@vortek.test', 'StrongPass!2026');
  const admin = await adminClient();

  const created = await alice.req('POST', '/api/support/threads', {
    topic: 'pin',
    subject: 'PIN reset help',
    body: 'I need to reset my withdrawal PIN.',
  });
  assert.equal(created.status, 201);
  const threadId = created.data.thread.id;

  const inbox = await admin.req('GET', '/api/admin/support/threads');
  const thread = inbox.data.threads.find((entry: any) => entry.id === threadId);
  assert.ok(thread, 'admin inbox lists the conversation');
  assert.ok(thread.unreadAdmin >= 1);

  const detail = await admin.req('GET', `/api/admin/support/threads/${threadId}`);
  assert.equal(detail.data.thread.unreadAdmin, 0, 'opening the thread clears unread');
  assert.equal(detail.data.thread.messages.length, 1);

  const reply = await admin.req('POST', `/api/admin/support/threads/${threadId}/messages`, { body: 'Open Settings → Withdrawal PIN to choose a new PIN.' });
  assert.equal(reply.status, 201);

  const notifications = await alice.req('GET', '/api/notifications');
  assert.ok(notifications.data.notifications.some((notification: any) => notification.kind === 'support_reply'));

  const bob = await login('bob@vortek.test', 'StrongPass!2026');
  const foreign = await bob.req('GET', `/api/support/threads/${threadId}`);
  assert.equal(foreign.status, 403);
});

test('admin queues expose pending deposits, withdrawals and unread support', async () => {
  const admin = await adminClient();
  const erin = await login('erin@vortek.test', 'StrongPass!2026');
  await erin.req('POST', '/api/support/threads', { topic: 'deposit', subject: 'Where is my deposit?', body: 'I sent a test payment and want to check it.' });
  const overview = await admin.req('GET', '/api/admin/overview');
  assert.equal(overview.status, 200);
  assert.ok(overview.data.queues.pendingDeposits >= 1);
  assert.ok(overview.data.queues.unreadSupport >= 1);
  assert.ok(overview.data.totals.users >= 4);
  assert.equal(overview.data.clock.simulated, false);
  const users = await admin.req('GET', '/api/admin/users?q=member');
  assert.ok(users.data.users.length >= 2);
});

test('public market quotes are labelled and do not require a session', async () => {
  const anonymous = makeClient();
  const quotes = await anonymous.req('GET', '/api/market/quotes?symbols=BTC,ETH');
  assert.equal(quotes.status, 200);
  assert.ok(Array.isArray(quotes.data.quotes));
  for (const quote of quotes.data.quotes) {
    assert.equal(typeof quote.symbol, 'string');
    assert.ok('source' in quote);
    assert.ok('fetchedAt' in quote);
  }
});

test('successful sign-ins do not consume the failed-attempt budget', async () => {
  const client = makeClient();
  for (let index = 0; index < 35; index += 1) {
    const result = await client.req('POST', '/api/auth/login', { email: 'tester@vortek.test', password: 'VortekTester!2026' });
    assert.equal(result.status, 200, `login ${index + 1} should succeed`);
  }
  const wrong = makeClient();
  const failed = await wrong.req('POST', '/api/auth/login', { email: 'tester@vortek.test', password: 'wrong-password' });
  assert.equal(failed.status, 401);
});
