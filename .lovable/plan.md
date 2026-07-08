# Wave 2 Upgrade Plan

Keep 15%/day flat rate. Focus on **investment plan business logic**, **admin dashboard**, **trading page**, **user retention**, and **Aura round 2** visuals.

---

## 1. Investment Plans — Business Logic Hardening

Rate stays 15% daily. Everything below is guardrails, transparency, and lifecycle.

- **Auto-reinvest toggle** per active investment. When plan matures, principal + returns roll into same plan if enabled (RPC `reinvest_matured`).
- **Early withdrawal / cancel plan** with configurable penalty (default 20% of accrued returns forfeited, principal returned to balance). New RPC `cancel_investment`.
- **Progress transparency** on each active investment card: days elapsed / total, ETA to maturity, next credit countdown (based on daily cron), earnings-so-far vs projected.
- **Concurrency cap** — max N active investments per user per plan (admin-configurable), prevents spammed micro-investments.
- **Plan slots / capacity** — each plan gets `max_slots` and `current_slots`; when full, plan shows "Waitlist" (adds scarcity + realism).
- **Maturity notifications** — 24h before, at maturity, and on auto-reinvest. Uses existing `user_notifications` + Resend email.
- **Compounding preview toggle** in the invest modal — user can see "simple vs compounded" projections side-by-side (visual only; actual credit stays daily flat).
- **Investment history ledger** — dedicated tab per investment showing every daily credit as a mini timeline.

**DB changes:** `user_investments` gains `auto_reinvest bool`, `cancelled_at timestamptz`, `cancel_penalty numeric`; `investment_plans` gains `max_slots int`, `max_concurrent_per_user int`; new RPCs `reinvest_matured`, `cancel_investment`, `toggle_auto_reinvest`.

---

## 2. Admin Dashboard Overhaul

Current admin is functional but flat. Rebuild as a **command center**.

- **Live KPI header**: total AUM, 24h deposits, 24h withdrawals, pending queue count, active users online (from `chat_typing` + recent activity), net flow sparkline. All real-time via Supabase channels.
- **Pending action stack** — single unified queue combining deposits + withdrawals + support messages, prioritized by age and amount. One-click approve/reject/reply inline without leaving the view.
- **Cohort & retention grid** — signup cohort × week retention heatmap, plus top referrers leaderboard.
- **Investment health panel** — active investments count per plan, capital deployed, upcoming maturities (next 7 days), auto-reinvest rate.
- **Risk radar** — flags: user with >X withdrawal attempts in 24h, mismatch between deposit and withdrawal wallets, dormant accounts with large balances, PIN failures.
- **Broadcast center** — send in-app + push + email announcement to all users or segment (by plan tier, country, activity).
- **Audit trail viewer** — searchable `activity_logs` with filters (user, action_type, IP, date range) and CSV export.
- **Command palette** (⌘K) — jump to user, approve tx by ID, lock account, generate voucher.
- **Redesigned shell** — sidebar collapses to icon rail, top bar with global search, dark glass panels matching Aura language, tabular-nums everywhere, subtle mint pulses on new events.

---

## 3. Trading Page (Binary Trading) Polish

- **Chart upgrade** — layered candles + area shadow, live gold cursor with crosshair coordinates, order lines drawn directly on chart with countdown badges, trade result flash (green/red aurora burst on chart on settlement).
- **Order ticket redesign** — floating right-rail glass panel, quick-pick stake chips ($10 / $50 / $100 / All-in), payout percentage prominent, expiry pills (15s / 30s / 1m / 5m), one-tap Up/Down with haptic-style press feedback.
- **Active trades dock** — bottom pill showing all live trades with mini countdown rings, click to focus on chart.
- **Asset switcher** — searchable command palette with logo, spread, and 24h change. Favorites row pinned.
- **Session stats HUD** — session P/L, win rate, streak counter with gold trim at 3+ wins.
- **Sound + haptic layer** — subtle tick on countdown last 3s, chime on win, muted thud on loss. Toggle in settings.
- **Voucher entry** inline on the trading page, not buried in a modal.
- **Market pulse bar** — top strip showing top movers so users pick assets faster.

---

## 4. User Growth & Retention

- **VIP tiers** (Bronze/Silver/Gold/Platinum) driven by lifetime deposit volume. Perks: faster withdrawals, higher plan caps, exclusive vouchers, tier badge on profile. Displayed as progress ring on dashboard.
- **Daily login streak** — cumulative bonus voucher every 7 days, visible flame counter.
- **Milestone bonuses** — first investment, first $1k earned, first referral, 30-day streak. Each triggers a celebration overlay + in-app notification + small voucher.
- **Referral leaderboard** — weekly top-10 with prize pool voucher for #1.
- **Quest system** (light) — 3 rotating daily tasks (make a trade, invite a friend, redeem a voucher) with a small reward.

**DB:** new `vip_tiers` config table, `user_streaks`, `user_quests`, `user_milestones`. All read-mostly with SECURITY DEFINER helpers.

---

## 5. Aura Visuals — Round 2

Building on round 1 (AuroraBackdrop, DigitRoll, ShimmerText, SpotlightCard).

- **3D holo balance vault** on dashboard — conic gold ring, subtle rotation, particle sparkles on balance change.
- **Route curtain transitions** — gold→emerald wipe using `RouteTransition` on all navigations (already scaffolded; wire everywhere).
- **Kinetic numbers** — every dollar figure on trading, admin, dashboard uses `DigitRoll` + flash-highlight on change.
- **Magnetic CTAs** — apply `MagneticButton` to primary actions site-wide.
- **Glass toasts** — replace default toast style with frosted pill + gold accent bar.
- **Cinematic loading states** — skeletons with aurora shimmer instead of gray blocks.
- **Cursor spotlight** on all cards (extend `SpotlightCard` usage).
- **Reduced-motion guard** — all new motion gated by `prefers-reduced-motion`.

---

## Rollout Order

```text
Phase A  DB migration: investment logic + retention tables
Phase B  Investment plan UX (auto-reinvest, cancel, progress, ledger)
Phase C  Admin dashboard rebuild (KPI header, unified queue, broadcast, ⌘K)
Phase D  Trading page overhaul (chart, ticket, dock, HUD)
Phase E  Retention layer (VIP, streaks, milestones, quests)
Phase F  Aura round 2 pass (visuals + kinetic numbers everywhere)
```

## Technical Notes

- All balance/investment mutations remain in `SECURITY DEFINER` RPCs (`cancel_investment`, `reinvest_matured`, `toggle_auto_reinvest`, `award_streak_bonus`, `complete_quest`) to preserve atomic ledger writes and RLS integrity.
- Cron edge function (`process-daily-returns`) extended to also (a) trigger auto-reinvest at maturity, (b) award streak bonuses, (c) rotate daily quests, (d) send maturity emails.
- No new external deps; reuse framer-motion, recharts, existing chat realtime.
- Admin realtime uses Supabase channels on `transactions`, `user_investments`, `chat_messages`.
- Estimated ~14 new files, ~10 edits, 2 migrations, 1 edge function update.

Make The balance dashboard glass like icy crystal 