import { id, type Db, type Row } from './db.ts';
import { ApiError, applyEntry, logActivity, requireCents } from './ledger.ts';
import { cryptoToCents, DEPOSIT_ASSETS, fromAtomic, type AssetDef } from './money.ts';
import { assignAddress, ensureAddressPool } from './addresses.ts';
import { lockQuote } from './market.ts';
import { notify, queueEmail } from './notify.ts';

export type CoinConfig = {
  asset: string;
  network: string;
  enabled: boolean;
  addressPoolSize: number;
  minConfirmations: number;
};

export function coinConfig(db: Db): CoinConfig[] {
  const stored = db.getSetting('deposit_coins', null) as CoinConfig[] | null;
  if (stored) return stored;
  return DEPOSIT_ASSETS.map((asset) => ({
    asset: asset.asset,
    network: asset.network,
    enabled: true,
    addressPoolSize: 30,
    minConfirmations: 1,
  }));
}

export function saveCoinConfig(db: Db, config: CoinConfig[], actorId: string) {
  const valid = new Set(DEPOSIT_ASSETS.map((asset) => `${asset.asset}:${asset.network}`));
  for (const coin of config) {
    if (!valid.has(`${coin.asset}:${coin.network}`)) throw new ApiError(400, `Unsupported coin/network ${coin.asset}:${coin.network}`);
  }
  db.setSetting('deposit_coins', config, actorId);
  for (const coin of config) {
    const asset = DEPOSIT_ASSETS.find((entry) => entry.asset === coin.asset && entry.network === coin.network);
    if (asset && coin.enabled) ensureAddressPool(db, asset, Math.max(1, Math.min(200, coin.addressPoolSize || 30)));
  }
}

export function depositAssetDef(db: Db, asset: string, network: string): AssetDef {
  const def = DEPOSIT_ASSETS.find((entry) => entry.asset === asset && entry.network === network);
  if (!def) throw new ApiError(400, 'Unsupported asset or network', 'unsupported_coin');
  const config = coinConfigSafe(db, def);
  if (!config.enabled) throw new ApiError(409, `${def.name} on ${def.networkLabel} is not enabled for deposits`, 'coin_disabled');
  return def;
}

function coinConfigSafe(db: Db, def: AssetDef): CoinConfig {
  return coinConfig(db).find((coin) => coin.asset === def.asset && coin.network === def.network) ?? {
    asset: def.asset,
    network: def.network,
    enabled: true,
    addressPoolSize: 30,
    minConfirmations: 1,
  };
}

export function createDeposit(db: Db, userId: string, asset: string, network: string) {
  const def = depositAssetDef(db, asset, network);
  const enabled = coinConfig(db).find((coin) => coin.asset === asset && coin.network === network);
  if (enabled && !enabled.enabled) throw new ApiError(409, 'That coin is not enabled for deposits', 'coin_disabled');

  const depositId = id('dep');
  return db.tx(() => {
    const address = assignAddress(db, def, depositId);
    const now = db.now();
    db.run(
      `INSERT INTO deposits (id, user_id, asset, network, address, status, expires_at, created_at, idempotency_key)
       VALUES (?, ?, ?, ?, ?, 'awaiting_payment', ?, ?, ?)`,
      [depositId, userId, asset, network, address, now + 60 * 60 * 1000, now, `deposit-create:${depositId}`],
    );
    return db.get<Row>('SELECT * FROM deposits WHERE id = ?', [depositId])!;
  });
}

export type ChainEventInput = {
  network: string;
  asset: string;
  txHash: string;
  toAddress: string;
  fromAddress?: string | null;
  amount: string;
  blockNumber?: number | null;
  note?: string | null;
};

/** Ingests an observed test-chain payment. Unmatched events always land in the exception queue. */
export function ingestChainEvent(db: Db, input: ChainEventInput) {
  const def = DEPOSIT_ASSETS.find((entry) => entry.network === input.network);
  if (!def) throw new ApiError(400, 'Unknown network', 'unknown_network');
  const decimals = def.decimals;
  const atomic = BigInt(Math.round(Number(input.amount) * 10 ** decimals)).toString();

  return db.tx(() => {
    const existing = db.get<Row>('SELECT * FROM chain_events WHERE network = ? AND tx_hash = ?', [input.network, input.txHash]);
    if (existing) return { event: existing, duplicate: true };

    const eventId = id('evt');
    db.run(
      `INSERT INTO chain_events (id, network, asset, tx_hash, to_address, from_address, amount_atomic, decimals, block_number, observed_at, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        eventId,
        input.network,
        input.asset,
        input.txHash,
        input.toAddress,
        input.fromAddress ?? null,
        atomic,
        decimals,
        input.blockNumber ?? null,
        db.now(),
        input.note ?? null,
      ],
    );

    const deposit = db.get<Row>('SELECT * FROM deposits WHERE address = ? ORDER BY created_at DESC LIMIT 1', [input.toAddress]);
    const raise = (reason: string, detail: string) => {
      db.run(`UPDATE chain_events SET status = 'exception', note = ? WHERE id = ?`, [reason, eventId]);
      db.run('INSERT INTO deposit_exceptions (id, chain_event_id, reason, detail, created_at) VALUES (?, ?, ?, ?, ?)', [
        id('exc'),
        eventId,
        reason,
        detail,
        db.now(),
      ]);
      return { event: db.get<Row>('SELECT * FROM chain_events WHERE id = ?', [eventId])!, duplicate: false, exception: reason };
    };

    if (!deposit) return raise('unknown_address', 'No deposit request uses this address');
    if (deposit.network !== input.network) return raise('wrong_network', `Expected ${deposit.network}, received ${input.network}`);
    if (deposit.asset !== input.asset) return raise('wrong_asset', `Expected ${deposit.asset}, received ${input.asset}`);
    if (deposit.status !== 'awaiting_payment') return raise('already_processed', `Deposit is ${deposit.status}`);
    if (BigInt(atomic) <= 0n) return raise('zero_amount', 'Payment amount is zero');

    const quote = lockQuote(db, deposit.asset);
    const amountCrypto = fromAtomic(atomic, decimals);
    const now = db.now();

    if (!quote) {
      db.run(
        `UPDATE deposits SET status = 'review', tx_hash = ?, tx_network = ?, amount_crypto = ?, amount_atomic = ?, decimals = ?,
           detected_at = ?, verified_at = ?, review_reason = ? WHERE id = ?`,
        [
          input.txHash,
          input.network,
          amountCrypto,
          atomic,
          decimals,
          now,
          now,
          'No trustworthy USD quote at verification time. Held for review instead of inventing a rate.',
          deposit.id,
        ],
      );
      db.run(`UPDATE chain_events SET status = 'matched', deposit_id = ? WHERE id = ?`, [deposit.id, eventId]);
      notify(db, {
        userId: deposit.user_id,
        kind: 'deposit_review',
        title: 'Deposit received, price pending',
        body: 'We detected your test payment. A USD price could not be verified, so a specialist will review it.',
        link: '/transactions',
        dedupeKey: `deposit-review:${deposit.id}`,
      });
      return { event: db.get<Row>('SELECT * FROM chain_events WHERE id = ?', [eventId])!, deposit: db.get<Row>('SELECT * FROM deposits WHERE id = ?', [deposit.id]) };
    }

    const usdCents = cryptoToCents(amountCrypto, decimals, quote.price);
    db.run(
      `UPDATE deposits SET status = 'pending', tx_hash = ?, tx_network = ?, amount_crypto = ?, amount_atomic = ?, decimals = ?,
         amount_usd_cents = ?, quote_id = ?, quote_price = ?, quote_source = ?, quote_fetched_at = ?, quote_simulated = ?,
         detected_at = ?, verified_at = ?, review_reason = NULL WHERE id = ?`,
      [
        input.txHash,
        input.network,
        amountCrypto,
        atomic,
        decimals,
        usdCents,
        quote.id,
        quote.price,
        quote.source,
        quote.fetchedAt,
        quote.simulated ? 1 : 0,
        now,
        now,
        deposit.id,
      ],
    );
    db.run(`UPDATE chain_events SET status = 'matched', deposit_id = ? WHERE id = ?`, [deposit.id, eventId]);
    notify(db, {
      userId: deposit.user_id,
      kind: 'deposit_pending',
      title: 'Deposit pending',
      body: `We matched your ${amountCrypto} ${deposit.asset} test payment. It is pending and not yet in your available balance.`,
      link: '/transactions',
      dedupeKey: `deposit-pending:${deposit.id}`,
    });
    return { event: db.get<Row>('SELECT * FROM chain_events WHERE id = ?', [eventId])!, deposit: db.get<Row>('SELECT * FROM deposits WHERE id = ?', [deposit.id]) };
  });
}

export function recheckDepositQuote(db: Db, depositId: string, actorId: string) {
  const deposit = db.get<Row>('SELECT * FROM deposits WHERE id = ?', [depositId]);
  if (!deposit) throw new ApiError(404, 'Deposit not found');
  if (deposit.status !== 'review') throw new ApiError(409, 'Only deposits held for review can be re-priced');
  if (!deposit.amount_crypto) throw new ApiError(409, 'Deposit has no verified crypto amount');
  const quote = lockQuote(db, deposit.asset);
  if (!quote) throw new ApiError(503, 'No trustworthy quote is available yet. Try again when the feed recovers.', 'quote_unavailable');
  const usdCents = cryptoToCents(deposit.amount_crypto, deposit.decimals, quote.price);
  db.run(
    `UPDATE deposits SET status = 'pending', amount_usd_cents = ?, quote_id = ?, quote_price = ?, quote_source = ?,
       quote_fetched_at = ?, quote_simulated = ?, review_reason = NULL WHERE id = ?`,
    [usdCents, quote.id, quote.price, quote.source, quote.fetchedAt, quote.simulated ? 1 : 0, depositId],
  );
  logActivity(db, {
    actorId,
    actorRole: 'admin',
    action: 'deposit.reprice',
    targetType: 'deposit',
    targetId: depositId,
    before: { status: deposit.status },
    after: { status: 'pending', quotePrice: quote.price, usdCents },
  });
  return db.get<Row>('SELECT * FROM deposits WHERE id = ?', [depositId])!;
}

export function approveDeposit(db: Db, depositId: string, adminId: string) {
  return db.tx(() => {
    const deposit = db.get<Row>('SELECT * FROM deposits WHERE id = ?', [depositId]);
    if (!deposit) throw new ApiError(404, 'Deposit not found');
    if (deposit.status === 'approved') throw new ApiError(409, 'This deposit was already approved', 'already_approved');
    if (deposit.status !== 'pending') throw new ApiError(409, `Deposit is ${deposit.status} and cannot be approved`, 'invalid_state');
    if (!deposit.amount_usd_cents) throw new ApiError(409, 'Deposit has no locked USD value');

    const { duplicate } = applyEntry(db, {
      userId: deposit.user_id,
      kind: 'deposit_credit',
      amountCents: deposit.amount_usd_cents,
      refType: 'deposit',
      refId: deposit.id,
      reason: `Deposit ${deposit.amount_crypto} ${deposit.asset} approved at locked quote ${deposit.quote_price}`,
      actorId: adminId,
      idempotencyKey: `deposit-approve:${deposit.id}`,
    });
    if (duplicate) throw new ApiError(409, 'This deposit was already credited', 'already_approved');

    db.run(`UPDATE deposits SET status = 'approved', reviewed_by = ?, reviewed_at = ? WHERE id = ?`, [adminId, db.now(), deposit.id]);
    const user = db.get<Row>('SELECT * FROM users WHERE id = ?', [deposit.user_id])!;
    notify(db, {
      userId: deposit.user_id,
      kind: 'deposit_approved',
      title: 'Deposit added to your balance',
      body: `$${(deposit.amount_usd_cents / 100).toFixed(2)} in test funds is now available.`,
      link: '/dashboard',
      dedupeKey: `deposit-approved:${deposit.id}`,
    });
    queueEmail(db, {
      to: user.email,
      subject: 'Your Vortek Capital test deposit was confirmed',
      kind: 'deposit_confirmed',
      refType: 'deposit',
      refId: deposit.id,
      dedupeKey: `email:deposit-approved:${deposit.id}`,
      body: [
        `Hi ${user.full_name},`,
        '',
        `Your simulated deposit of ${deposit.amount_crypto} ${deposit.asset} was verified and credited.`,
        `Amount: $${(deposit.amount_usd_cents / 100).toFixed(2)} USD (locked at first verification).`,
        `Quote source: ${deposit.quote_source}, ${new Date(deposit.quote_fetched_at).toISOString()}.`,
        '',
        'This is a private staging environment. Balances are simulated test funds and cannot be withdrawn as real money.',
        '',
        'Vortek Capital',
      ].join('\n'),
    });
    return db.get<Row>('SELECT * FROM deposits WHERE id = ?', [deposit.id])!;
  });
}

export function rejectDeposit(db: Db, depositId: string, adminId: string, reason: string) {
  if (!reason || reason.trim().length < 4) throw new ApiError(400, 'A reason of at least 4 characters is required');
  return db.tx(() => {
    const deposit = db.get<Row>('SELECT * FROM deposits WHERE id = ?', [depositId]);
    if (!deposit) throw new ApiError(404, 'Deposit not found');
    if (deposit.status === 'approved') throw new ApiError(409, 'Approved deposits cannot be rejected');
    if (deposit.status === 'rejected') throw new ApiError(409, 'Deposit already rejected');
    db.run(`UPDATE deposits SET status = 'rejected', reviewed_by = ?, reviewed_at = ?, review_reason = ? WHERE id = ?`, [
      adminId,
      db.now(),
      reason.trim(),
      depositId,
    ]);
    notify(db, {
      userId: deposit.user_id,
      kind: 'deposit_rejected',
      title: 'Deposit could not be credited',
      body: `Reason: ${reason.trim()}. Contact support if you need help.`,
      link: '/support',
      dedupeKey: `deposit-rejected:${deposit.id}`,
    });
    logActivity(db, { actorId: adminId, actorRole: 'admin', action: 'deposit.reject', targetType: 'deposit', targetId: depositId, reason });
    return db.get<Row>('SELECT * FROM deposits WHERE id = ?', [depositId])!;
  });
}

export function expireStaleDeposits(db: Db) {
  const now = db.now();
  const stale = db.all<Row>(`SELECT id FROM deposits WHERE status = 'awaiting_payment' AND expires_at <= ?`, [now]);
  for (const row of stale) {
    db.run(`UPDATE deposits SET status = 'expired' WHERE id = ? AND status = 'awaiting_payment'`, [row.id]);
  }
  return stale.length;
}

export function serializeDeposit(row: Row) {
  const def = DEPOSIT_ASSETS.find((entry) => entry.asset === row.asset && entry.network === row.network);
  return {
    id: row.id,
    asset: row.asset,
    network: row.network,
    networkLabel: def?.networkLabel ?? row.network,
    address: row.address,
    amountCrypto: row.amount_crypto,
    amountUsd: row.amount_usd_cents == null ? null : row.amount_usd_cents / 100,
    status: row.status,
    statusLabel:
      row.status === 'awaiting_payment'
        ? 'Awaiting payment'
        : row.status === 'pending'
          ? 'Pending'
          : row.status === 'review'
            ? 'In review'
            : row.status === 'approved'
              ? 'Credited'
              : row.status === 'rejected'
                ? 'Rejected'
                : 'Expired',
    txHash: row.tx_hash,
    quote: row.quote_price
      ? {
          price: Number(row.quote_price),
          source: row.quote_source,
          fetchedAt: row.quote_fetched_at,
          simulated: Boolean(row.quote_simulated),
        }
      : null,
    detectedAt: row.detected_at,
    verifiedAt: row.verified_at,
    reviewedAt: row.reviewed_at,
    reviewReason: row.review_reason,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

export function userDeposits(db: Db, userId: string) {
  return db.all<Row>('SELECT * FROM deposits WHERE user_id = ? ORDER BY created_at DESC', [userId]).map(serializeDeposit);
}

export function pendingDepositSummary(db: Db) {
  return db.get<{ count: number; total: number }>(
    `SELECT COUNT(*) AS count, COALESCE(SUM(amount_usd_cents), 0) AS total FROM deposits WHERE status IN ('pending', 'review')`,
  )!;
}

export function adjustDepositUsd(db: Db, depositId: string, cents: number, adminId: string, reason: string) {
  const deposit = db.get<Row>('SELECT * FROM deposits WHERE id = ?', [depositId]);
  if (!deposit) throw new ApiError(404, 'Deposit not found');
  if (deposit.status === 'approved') throw new ApiError(409, 'Approved deposits cannot be re-priced');
  const value = requireCents(cents, 'Amount');
  db.run('UPDATE deposits SET amount_usd_cents = ?, review_reason = ? WHERE id = ?', [value, reason, depositId]);
  logActivity(db, {
    actorId: adminId,
    actorRole: 'admin',
    action: 'deposit.adjust_usd',
    targetType: 'deposit',
    targetId: depositId,
    reason,
    before: { amountUsdCents: deposit.amount_usd_cents },
    after: { amountUsdCents: value },
  });
  return db.get<Row>('SELECT * FROM deposits WHERE id = ?', [depositId])!;
}
