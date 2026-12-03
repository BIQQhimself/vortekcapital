import { createHash } from 'node:crypto';
import { id, type Db, type Row } from './db.ts';
import { ApiError, applyEntry, getAccount, logActivity } from './ledger.ts';
import { planMinimumCents } from './money.ts';
import { notify, queueEmail } from './notify.ts';

export const PLAN_TERM_DAYS = 30;

export type PlanSeed = {
  id: number;
  slug: string;
  name: string;
  theme: string;
  summary: string;
  risk: 'Low' | 'Moderate' | 'High' | 'Very high';
  exitRule: string;
  volatilityBps: number;
  image: string;
  credit: string;
  license: string;
};

export const PLAN_SEEDS: PlanSeed[] = [
  { id: 1, slug: 'neural-compute', name: 'Neural Compute Frontier', theme: 'AI', summary: 'Data-centre capacity, accelerators and power contracts behind model training.', risk: 'Very high', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 240, image: 'https://images.unsplash.com/photo-1591405351990-4726e331f141?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 2, slug: 'applied-intelligence', name: 'Applied Intelligence Fund', theme: 'AI', summary: 'Enterprise software teams shipping model-assisted workflows.', risk: 'High', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 200, image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 3, slug: 'autonomous-systems', name: 'Autonomous Systems Lab', theme: 'AI', summary: 'Robotics, perception and autonomy tooling with long commercial horizons.', risk: 'Very high', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 260, image: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 4, slug: 'semiconductor-cycle', name: 'Semiconductor Cycle', theme: 'Technology', summary: 'Foundry, memory and equipment makers across the chip cycle.', risk: 'High', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 190, image: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 5, slug: 'cloud-infrastructure', name: 'Cloud Infrastructure Index', theme: 'Technology', summary: 'Hyperscale compute, networking and storage providers.', risk: 'Moderate', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 130, image: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 6, slug: 'global-equity-core', name: 'Global Equity Core', theme: 'Stocks', summary: 'Broad developed-market equity exposure with sector balance.', risk: 'Moderate', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 95, image: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 7, slug: 'dividend-quality', name: 'Dividend Quality Basket', theme: 'Stocks', summary: 'Cash-generative companies with consistent distribution records.', risk: 'Low', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 60, image: 'https://images.unsplash.com/photo-1522083165195-3424ed129620?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 8, slug: 'bitcoin-treasury', name: 'Bitcoin Treasury Strategy', theme: 'Crypto', summary: 'Spot bitcoin exposure modelled on corporate treasury programmes.', risk: 'Very high', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 280, image: 'https://images.unsplash.com/photo-1518546305927-5a555bb7020d?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 9, slug: 'ethereum-ecosystem', name: 'Ethereum Ecosystem', theme: 'Crypto', summary: 'Settlement layers, rollups and staking infrastructure.', risk: 'High', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 230, image: 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 10, slug: 'digital-assets-momentum', name: 'Digital Assets Momentum', theme: 'Crypto', summary: 'Trend-following rules across large-cap digital assets.', risk: 'Very high', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 300, image: 'https://images.unsplash.com/photo-1622630998477-20aa696ecb05?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 11, slug: 'precious-metals', name: 'Precious Metals Reserve', theme: 'Commodities', summary: 'Gold and silver as a defensive store of value sleeve.', risk: 'Low', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 70, image: 'https://images.unsplash.com/photo-1610375461246-83df859d849d?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 12, slug: 'energy-transition-metals', name: 'Energy Transition Metals', theme: 'Commodities', summary: 'Copper, lithium and nickel tied to grid and battery build-out.', risk: 'High', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 175, image: 'https://images.unsplash.com/photo-1466611653911-95081537e5b7?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 13, slug: 'agricultural-supply', name: 'Agricultural Supply Chain', theme: 'Commodities', summary: 'Grains, fertiliser and logistics exposed to harvest cycles.', risk: 'Moderate', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 120, image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 14, slug: 'crude-refining', name: 'Crude & Refining Cycle', theme: 'Commodities', summary: 'Crude benchmarks and refining margins across the energy complex.', risk: 'High', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 165, image: 'https://live.staticflickr.com/4119/4776528643_18471f0f3b_b.jpg', credit: 'roger4336 / Flickr', license: 'CC BY-SA 2.0' },
  { id: 15, slug: 'platform-leaders', name: 'Platform Leaders', theme: 'Individual companies', summary: 'Concentrated positions in scaled consumer and enterprise platforms.', risk: 'High', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 185, image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 16, slug: 'healthcare-innovation', name: 'Healthcare Innovation Leaders', theme: 'Individual companies', summary: 'Therapeutics, diagnostics and device makers in clinical growth.', risk: 'Moderate', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 140, image: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
  { id: 17, slug: 'g10-carry', name: 'G10 Currency Carry', theme: 'Forex', summary: 'Rate-differential strategies across major currency pairs.', risk: 'Moderate', exitRule: 'Locked 30 days in private test. Principal released at maturity.', volatilityBps: 85, image: 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=900&h=600&fit=crop&q=75&auto=format', credit: 'Unsplash', license: 'Unsplash License' },
];

export function seedPlans(db: Db) {
  for (const plan of PLAN_SEEDS) {
    db.run(
      `INSERT INTO plans (id, slug, name, theme, summary, min_cents, term_days, risk_level, exit_rule, image_path, image_credit, image_license, illustrative, daily_volatility_bps, enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 1)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, theme = excluded.theme, summary = excluded.summary,
         min_cents = excluded.min_cents, risk_level = excluded.risk_level, exit_rule = excluded.exit_rule,
         image_path = excluded.image_path, image_credit = excluded.image_credit, image_license = excluded.image_license, daily_volatility_bps = excluded.daily_volatility_bps`,
      [
        plan.id,
        plan.slug,
        plan.name,
        plan.theme,
        plan.summary,
        planMinimumCents(plan.id),
        PLAN_TERM_DAYS,
        plan.risk,
        plan.exitRule,
        plan.image,
        plan.credit,
        plan.license,
        plan.volatilityBps,
      ],
    );
  }
}

export function listPlans(db: Db) {
  return db.all<Row>('SELECT * FROM plans ORDER BY id').map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    theme: row.theme,
    summary: row.summary,
    minUsd: row.min_cents / 100,
    termDays: row.term_days,
    risk: row.risk_level,
    exitRule: row.exit_rule,
    image: row.image_path,
    imageCredit: row.image_credit,
    imageLicense: row.image_license,
    illustrative: Boolean(row.illustrative),
    volatilityBps: row.daily_volatility_bps,
    enabled: Boolean(row.enabled),
  }));
}

/** Deterministic simulated daily result in basis points of principal, centred at zero. */
export function dailyPnlBps(seed: string, dayIndex: number, volatilityBps: number) {
  const digest = createHash('sha256').update(`${seed}:${dayIndex}`).digest();
  const unit = digest.readUInt32BE(0) / 0xffffffff;
  const skew = (digest.readUInt32BE(4) / 0xffffffff) * 0.25;
  return Math.round((unit * 2 - 1) * volatilityBps + skew * volatilityBps * 0.2);
}

export function openPosition(db: Db, userId: string, planId: number, amountCents: number, idempotencyKey?: string) {
  const plan = db.get<Row>('SELECT * FROM plans WHERE id = ? AND enabled = 1', [planId]);
  if (!plan) throw new ApiError(404, 'Plan not found');
  const amount = Math.round(Number(amountCents));
  if (!Number.isFinite(amount) || amount < plan.min_cents) {
    throw new ApiError(400, `Minimum for ${plan.name} is $${(plan.min_cents / 100).toFixed(2)}`, 'below_minimum');
  }
  const account = getAccount(db, userId);
  if (account.available_cents < amount) throw new ApiError(409, 'Insufficient available balance', 'insufficient_funds');

  const positionId = id('pos');
  const key = idempotencyKey?.trim() || `plan-open:${positionId}`;
  return db.tx(() => {
    const existing = db.get<Row>('SELECT * FROM plan_positions WHERE idempotency_key = ?', [key]);
    if (existing) return existing;
    const now = db.now();
    applyEntry(db, {
      userId,
      amountCents: -amount,
      reservedDeltaCents: amount,
      kind: 'plan_principal_lock',
      refType: 'plan_position',
      refId: positionId,
      reason: `${plan.name} principal locked for ${plan.term_days} days`,
      idempotencyKey: `plan-lock:${positionId}`,
    });
    db.run(
      `INSERT INTO plan_positions (id, user_id, plan_id, principal_cents, status, opened_at, matures_at, credited_gains_cents, scenario_seed, idempotency_key)
       VALUES (?, ?, ?, ?, 'active', ?, ?, 0, ?, ?)`,
      [positionId, userId, planId, amount, now, now + plan.term_days * 86_400_000, id('seed'), key],
    );
    const user = db.get<Row>('SELECT * FROM users WHERE id = ?', [userId])!;
    notify(db, {
      userId,
      kind: 'plan_opened',
      title: `${plan.name} opened`,
      body: `$${(amount / 100).toFixed(2)} test principal is locked. Performance posts every 24 hours.`,
      link: '/active-investments',
      dedupeKey: `plan-opened:${positionId}`,
    });
    queueEmail(db, {
      to: user.email,
      subject: `Your Vortek Capital test plan is open: ${plan.name}`,
      kind: 'plan_opened',
      refType: 'plan_position',
      refId: positionId,
      dedupeKey: `email:plan-opened:${positionId}`,
      body: [
        `Hi ${user.full_name},`,
        '',
        `Your simulated plan ${plan.name} is open.`,
        `Principal: $${(amount / 100).toFixed(2)} USD (test funds)`,
        `Term: ${plan.term_days} days, maturing ${new Date(now + plan.term_days * 86_400_000).toISOString().slice(0, 10)}`,
        `Minimum for this plan: $${(plan.min_cents / 100).toFixed(2)}`,
        '',
        'Daily results are simulated and may be positive or negative. Only credited gains are withdrawable before maturity.',
        '',
        'Vortek Capital',
      ].join('\n'),
    });
    logActivity(db, {
      actorId: userId,
      actorRole: 'user',
      action: 'plan.open',
      targetType: 'plan_position',
      targetId: positionId,
      after: { planId, principalCents: amount },
    });
    return db.get<Row>('SELECT * FROM plan_positions WHERE id = ?', [positionId])!;
  });
}

/** Posts every due daily result and matures positions. Idempotent per (position, day). */
export function runPlanEngine(db: Db) {
  const now = db.now();
  const positions = db.all<Row>(`SELECT p.*, pl.name AS plan_name, pl.daily_volatility_bps, pl.term_days FROM plan_positions p JOIN plans pl ON pl.id = p.plan_id WHERE p.status = 'active'`);
  let posted = 0;
  let matured = 0;

  for (const position of positions) {
    const elapsedDays = Math.floor((now - position.opened_at) / 86_400_000);
    const dueDays = Math.min(elapsedDays, position.term_days);
    for (let day = 1; day <= dueDays; day += 1) {
      const exists = db.get<Row>('SELECT id FROM plan_performance WHERE position_id = ? AND day_index = ?', [position.id, day]);
      if (exists) continue;
      const pnlBps = dailyPnlBps(position.scenario_seed, day, position.daily_volatility_bps);
      const pnl = Math.round((position.principal_cents * pnlBps) / 10_000);
      db.tx(() => {
        const fresh = db.get<Row>('SELECT * FROM plan_positions WHERE id = ?', [position.id])!;
        if (fresh.status !== 'active') return;
        if (pnl >= 0) {
          applyEntry(db, {
            userId: fresh.user_id,
            amountCents: pnl,
            kind: 'plan_gain',
            refType: 'plan_position',
            refId: fresh.id,
            reason: `Simulated day ${day} gain (${(pnlBps / 100).toFixed(2)}% of principal)`,
            idempotencyKey: `plan-day:${fresh.id}:${day}`,
          });
        } else {
          const credit = Math.max(0, Math.min(-pnl, fresh.credited_gains_cents));
          if (credit > 0) {
            applyEntry(db, {
              userId: fresh.user_id,
              amountCents: -credit,
              kind: 'plan_loss',
              refType: 'plan_position',
              refId: fresh.id,
              reason: `Simulated day ${day} loss (${(pnlBps / 100).toFixed(2)}% of principal)`,
              idempotencyKey: `plan-day:${fresh.id}:${day}`,
            });
          }
        }
        db.run(
          `INSERT INTO plan_performance (id, position_id, day_index, pnl_cents, credited_cents, posted_at, note)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            id('perf'),
            fresh.id,
            day,
            pnl,
            pnl > 0 ? pnl : -Math.max(0, Math.min(-pnl, fresh.credited_gains_cents)),
            now,
            pnl >= 0 ? 'Simulated gain credited' : 'Simulated loss applied to credited gains only',
          ],
        );
        db.run('UPDATE plan_positions SET credited_gains_cents = MAX(0, credited_gains_cents + ?) WHERE id = ?', [pnl, fresh.id]);
      });
      posted += 1;
    }

    if (now >= position.matures_at) {
      db.tx(() => {
        const fresh = db.get<Row>('SELECT * FROM plan_positions WHERE id = ?', [position.id])!;
        if (fresh.status !== 'active') return;
        applyEntry(db, {
          userId: fresh.user_id,
          amountCents: fresh.principal_cents,
          reservedDeltaCents: -fresh.principal_cents,
          kind: 'plan_principal_release',
          refType: 'plan_position',
          refId: fresh.id,
          reason: 'Plan matured: principal released',
          idempotencyKey: `plan-release:${fresh.id}`,
        });
        db.run(`UPDATE plan_positions SET status = 'matured', released_at = ? WHERE id = ?`, [db.now(), fresh.id]);
        notify(db, {
          userId: fresh.user_id,
          kind: 'plan_matured',
          title: 'Plan matured',
          body: `${position.plan_name} matured. $${(fresh.principal_cents / 100).toFixed(2)} test principal is available again.`,
          link: '/active-investments',
          dedupeKey: `plan-matured:${fresh.id}`,
        });
      });
      matured += 1;
    }
  }
  return { posted, matured };
}

export function serializePosition(db: Db, row: Row) {
  const plan = db.get<Row>('SELECT * FROM plans WHERE id = ?', [row.plan_id])!;
  const performance = db.all<Row>('SELECT * FROM plan_performance WHERE position_id = ? ORDER BY day_index', [row.id]);
  const now = db.now();
  return {
    id: row.id,
    planId: row.plan_id,
    planName: plan.name,
    theme: plan.theme,
    risk: plan.risk_level,
    principalUsd: row.principal_cents / 100,
    status: row.status,
    openedAt: row.opened_at,
    maturesAt: row.matures_at,
    releasedAt: row.released_at,
    creditedGainsUsd: row.credited_gains_cents / 100,
    daysElapsed: Math.min(plan.term_days, Math.max(0, Math.floor((now - row.opened_at) / 86_400_000))),
    termDays: plan.term_days,
    nextPostAt: row.status === 'active' ? Math.min(row.matures_at, row.opened_at + (Math.floor((now - row.opened_at) / 86_400_000) + 1) * 86_400_000) : null,
    performance: performance.map((entry) => ({
      day: entry.day_index,
      pnlUsd: entry.pnl_cents / 100,
      creditedUsd: entry.credited_cents / 100,
      postedAt: entry.posted_at,
      note: entry.note,
    })),
  };
}

export function userPositions(db: Db, userId: string) {
  return db
    .all<Row>('SELECT * FROM plan_positions WHERE user_id = ? ORDER BY opened_at DESC', [userId])
    .map((row) => serializePosition(db, row));
}
