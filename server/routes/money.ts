import { Router } from 'express';
import { wrap, requireString } from '../lib/http.ts';
import { getDb } from '../lib/db.ts';
import { requireAuth } from '../lib/auth.ts';
import { ApiError } from '../lib/ledger.ts';
import { coinConfig, createDeposit, depositAssetDef, ingestChainEvent, serializeDeposit, userDeposits } from '../lib/deposits.ts';
import { getQuote } from '../lib/market.ts';
import { DEPOSIT_ASSETS, centsToUsd, cryptoAmountForCents } from '../lib/money.ts';
import { pinStatus, requestWithdrawal, userWithdrawals, withdrawalOptions } from '../lib/withdrawals.ts';
import { redeemVoucher } from '../lib/vouchers.ts';
import { createThread, getThread, listUserThreads, replyToThread, SUPPORT_TOPICS } from '../lib/support.ts';

const router = Router();

router.get(
  '/deposits/options',
  wrap((req, res) => {
    const db = getDb();
    requireAuth(req);
    const config = coinConfig(db);
    const coins = DEPOSIT_ASSETS.map((asset) => {
      const setting = config.find((coin) => coin.asset === asset.asset && coin.network === asset.network);
      return {
        asset: asset.asset,
        name: asset.name,
        network: asset.network,
        networkLabel: asset.networkLabel,
        decimals: asset.decimals,
        enabled: setting?.enabled ?? true,
        minConfirmations: setting?.minConfirmations ?? 1,
        testOnly: true,
      };
    });
    res.json({ coins, testnet: true });
  }),
);

router.post(
  '/deposits',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    const asset = requireString(req.body?.asset, 'Asset', 20).toUpperCase();
    const network = requireString(req.body?.network, 'Network', 40);
    const deposit = createDeposit(db, user.id, asset, network);
    res.status(201).json({ deposit: serializeDeposit(deposit) });
  }),
);

router.get(
  '/deposits',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    res.json({ deposits: userDeposits(db, user.id) });
  }),
);

router.get(
  '/deposits/:id',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    const deposit = db.get<any>('SELECT * FROM deposits WHERE id = ? AND user_id = ?', [req.params.id, user.id]);
    if (!deposit) throw new ApiError(404, 'Deposit not found');
    res.json({ deposit: serializeDeposit(deposit) });
  }),
);

/**
 * Test-chain adapter: records an inbound payment for one of the caller's own
 * addresses so the detection path can be exercised end to end. Nothing leaves the app.
 */
router.post(
  '/deposits/:id/simulate-payment',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    const deposit = db.get<any>('SELECT * FROM deposits WHERE id = ? AND user_id = ?', [req.params.id, user.id]);
    if (!deposit) throw new ApiError(404, 'Deposit not found');
    if (deposit.status !== 'awaiting_payment') throw new ApiError(409, 'This deposit is no longer awaiting payment', 'invalid_state');
    const def = depositAssetDef(db, deposit.asset, deposit.network);
    const quote = getQuote(db, deposit.asset);
    const amount = req.body?.amountCrypto
      ? String(req.body.amountCrypto)
      : cryptoAmountForCents(25_000, def.decimals, quote && !quote.stale ? quote.price : '1');
    const result = ingestChainEvent(db, {
      network: deposit.network,
      asset: deposit.asset,
      txHash: `0x${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`,
      toAddress: deposit.address,
      fromAddress: 'TEST-FAUCET',
      amount,
      note: 'Simulated test payment created from the deposit screen',
    });
    res.status(201).json({
      matched: Boolean(result.deposit),
      deposit: result.deposit ? serializeDeposit(result.deposit) : null,
      exception: 'exception' in result ? result.exception : null,
    });
  }),
);

router.get(
  '/withdrawals/options',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    res.json({ options: withdrawalOptions(), pin: pinStatus(db, user.id) });
  }),
);

router.post(
  '/withdrawals',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    const amountUsd = Number(req.body?.amountUsd);
    if (!Number.isFinite(amountUsd) || amountUsd <= 0) throw new ApiError(400, 'Enter a withdrawal amount');
    const withdrawal = requestWithdrawal(
      db,
      user.id,
      {
        amountCents: Math.round(amountUsd * 100),
        destination: String(req.body?.destination ?? ''),
        pin: String(req.body?.pin ?? ''),
        idempotencyKey: req.body?.idempotencyKey ? String(req.body.idempotencyKey) : undefined,
      },
      req.ip ?? null,
    );
    res.status(201).json({
      withdrawal: {
        id: withdrawal.id,
        status: withdrawal.status,
        amountUsd: withdrawal.amount_usd_cents / 100,
        feeUsd: withdrawal.fee_cents / 100,
        netUsd: withdrawal.net_cents / 100,
        destination: withdrawal.destination,
      },
    });
  }),
);

router.get(
  '/withdrawals',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    res.json({ withdrawals: userWithdrawals(db, user.id) });
  }),
);

router.post(
  '/vouchers/redeem',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    const result = redeemVoucher(db, user.id, requireString(req.body?.code, 'Voucher code', 40));
    res.json(result);
  }),
);

router.get(
  '/support/topics',
  wrap((_req, res) => res.json({ topics: SUPPORT_TOPICS })),
);

router.get(
  '/support/threads',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    res.json({ threads: listUserThreads(db, user.id) });
  }),
);

router.post(
  '/support/threads',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    const thread = createThread(db, user.id, {
      topic: String(req.body?.topic ?? 'other'),
      subject: String(req.body?.subject ?? ''),
      body: String(req.body?.body ?? ''),
    });
    res.status(201).json({ thread });
  }),
);

router.get(
  '/support/threads/:id',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    res.json({ thread: getThread(db, req.params.id, user.id, 'user') });
  }),
);

router.post(
  '/support/threads/:id/messages',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    const body = requireString(req.body?.body, 'Message', 4000);
    const result = replyToThread(db, req.params.id, user.id, 'user', body);
    res.status(201).json(result);
  }),
);

router.get(
  '/balance',
  wrap((req, res) => {
    const db = getDb();
    const user = requireAuth(req);
    const account = db.get<any>('SELECT * FROM accounts WHERE user_id = ?', [user.id])!;
    res.json({
      availableUsd: account.available_cents / 100,
      reservedUsd: account.reserved_cents / 100,
      totalUsd: (account.available_cents + account.reserved_cents) / 100,
      display: centsToUsd(account.available_cents),
    });
  }),
);

export default router;
