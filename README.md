# Vortek Capital 2.0 — open demo exchange

Vortek Capital is an open demo workspace for exploring exchange-style flows: testnet deposits, USD
balances, binary trades, themed investment plans, withdrawals, vouchers and support. Anyone can create
an account; no invite code is required.

> **Simulated funds only.** Balances, settlements and results are simulated. There are no mainnet
> deposits, no real payouts and no live order routing in this build. Testnet addresses accept demo
> payments only. CoinGecko quotes are real market data and are labelled with source and
> freshness; replay prices are clearly marked simulated.

## Stack

- Frontend: Vite + React 18 + TypeScript + Tailwind, React Router, TanStack Query
- Backend: Node 24 + Express + SQLite (`node:sqlite`), cookie sessions, server-side settlement
- Tests: `node --test` integration suite, Playwright end-to-end (desktop + mobile Chromium)

The original Lovable/Supabase prototype was replaced with the self-hosted Node API in `server/`.
The unused Supabase edge functions and migrations were removed; earlier revisions in Git history still contain them.

## Quick start

Requires Node 22.12 or newer (developed on v24.22.3).

```sh
npm ci                # reproducible install from package-lock.json
npm run db:reset      # create SQLite schema + seed plans, assets, demo admin and member
npm run dev           # API on :12001, Vite on :12000 (proxies /api)
```

Open http://localhost:12000.

Seeded accounts (override with `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `TESTER_EMAIL` / `TESTER_PASSWORD`
before `db:reset`):

| Role | Email | Password |
| --- | --- | --- |
| Super Admin | `admin@vortek.test` | `VortekAdmin!2026` |
| Demo member | `tester@vortek.test` | `VortekTester!2026` |

Registration is open: anyone can create an account from `/auth`. Change the seeded admin password
before sharing a URL. In production, `NODE_ENV=production` requires `ADMIN_PASSWORD` (12+ characters)
and does not seed the demo member unless `SEED_DEMO_ACCOUNT=true`.

### Production-style local run

```sh
npm run build         # tsc -b + vite build into dist/
NODE_ENV=production ADMIN_PASSWORD='use-a-long-random-password' npm start
                      # Node serves the API and dist/ on PORT (default 12001)
```

Open http://localhost:12001. Production mode refuses to start without a 12+ character
`ADMIN_PASSWORD`, and it does not seed the demo member.

### Real-money mode

Real-money mode is blocked by design in this build. Setting `REAL_MONEY_ENABLED=true` makes the
server refuse to start until licensed custody, KYC/AML, banking, market-data and compliance adapters
exist. The Super Admin overview shows the current checklist and marks each missing item.

The build does not contain those adapters. Do not enable mainnet funds, custody or payouts without
written approval, a licence for each operating jurisdiction, and an independent security review.

## Configuration

Copy `.env.example` to `.env` and fill in what you need. Secrets stay server-side; nothing is
exposed to the browser.

| Variable | Purpose |
| --- | --- |
| `PORT` | API/static server port (default `12001`) |
| `DATABASE_FILE` | SQLite path (default `server/data/vortek.sqlite`) |
| `ADMIN_*`, `TESTER_*` | Seed credentials, used only on first seed/reset |
| `COINGECKO_API_KEY` | Optional CoinGecko demo key; free tier works without one |
| `FINNHUB_API_KEY`, `TWELVEDATA_API_KEY`, `OANDA_API_KEY` | Optional non-crypto feeds, enabled per provider in Super Admin → Market data |

## What is implemented

- **Interface (V2)**: graphite/platinum design system with an electric-blue accent, original brand
  symbol and PWA icons, Space Grotesk display type, tabular financial figures, light/dark themes and
  reduced motion support. Public landing, privacy, terms and risk pages.
- **Dashboard**: Standard and Professional modes with a persisted choice. Market ticker, USD
  portfolio, watchlist, open positions, recent activity, deposit and withdraw actions. Professional
  adds allocation, exposure, utilisation, a dense activity table and widget visibility toggles.
- **Wallet**: `/wallet` summarises available, reserved, locked and pending demo funds with funding
  actions and recent movements.
- **Deposits**: BTC (Bitcoin testnet), USDT (TRON Nile), SOL (Solana devnet). Unique address per
  request, QR from that address, network shown, old instructions preserved. Simulated payment
  detection verifies network, destination, asset, amount and transaction evidence. Matched deposits
  show **Pending**, are excluded from available funds, and credit once on approval at the USD value
  locked at first verification. Unmatched or wrong-network payments go to an exception queue.
- **Withdrawals**: USDT on TRON, manual approval, balance reserved once, released on decline,
  approval and payout confirmation tracked separately. PIN is set privately in Settings; Support can
  start a reset but never sees the PIN.
- **Binary trading**: searchable asset picker, ticker strip, chart beside controls on desktop,
  chart-first mobile layout with a sticky Up/Down bar, fullscreen chart, crosshair/OHLC tooltip,
  expiry from 5 seconds on the replay feed, countdown, open trades and history. Server-side expiry and settlement; unverifiable expiry voids the trade and returns the
  stake once. Live crypto feeds cannot accept 5-second trades.
- **Plans**: 17 concepts across AI, stocks, crypto, technology, commodities, individual companies and
  forex, with licensed illustrative photography and credits. Minimums follow
  `500 × 1.119^(n − 1)` rounded once to cents. 30-day lock, daily demo performance entries,
  credited gains withdrawable before maturity, principal released at maturity. No fixed yield.
- **Super Admin**: pending deposits, withdrawals, unread support and user management on the home
  screen; searchable user profiles with balance, activity, support history and reasoned adjustments;
  deposit coin/network toggles and address pools; provider and symbol mapping with feed health;
  expiring single-use vouchers; shared support inbox; demo email outbox; audit log; demo clock.
- **Support and email**: one Get help entry point per viewport, topic cards for deposits,
  withdrawals, PIN setup and more, unread state, shared admin inbox.
  Email confirmations are written to the demo outbox only (deposits, confirmed withdrawals,
  investment openings) and deduplicated on retries.

## Market data rules

- Crypto dashboard quotes come from CoinGecko's free API, batched and cached server-side, with source
  and age shown. The key never reaches the browser.
- Non-crypto providers are disabled by default and must be configured by the Super Admin with
  server-side keys. Missing, disabled, closed or stale feeds block new trades and show why.
- CoinGecko's free cached quotes cannot verify a five-second expiry, so 5-second demo expiries are enabled
  only on the clearly labelled replay feed.

## Testing

```sh
npm run lint          # ESLint (0 errors; only fast-refresh warnings)
npm test              # backend integration suite (22 tests)
npm run build         # typecheck + production build
npx playwright test   # 44 end-to-end tests: desktop 1440×900 and Pixel 7
```

Playwright needs a built app and a running server:

```sh
npm run build && npm start &
npx playwright install chromium
npx playwright test
```

Screenshots from the last run land in `artifacts/` (ignored by git). The V2 review set is in
`artifacts/after/`.

## Layout

```
server/            Express API, SQLite schema, ledger, deposits, withdrawals, plans, trading, admin
server/test/       node --test integration suite
src/               React app (pages, components, contexts, lib)
e2e/               Playwright flows
public/            static manifest, cleanup-only sw.js, icons
docs/              staging deployment and usability scripts
```

## PWA notes (per AGENTS.md)

- `public/manifest.webmanifest` is static and used for home-screen installation.
- No service worker is registered by the app and no app-shell caching is used.
- `public/sw.js` remains for one cleanup release: returning installations update it, it removes only
  its own workbox precache/runtime caches (plus the old `crypto-prices-cache`), preserves messaging
  caches, then unregisters itself.
- Settings includes install instructions for iOS, Android and desktop. A reload always fetches the
  latest deployment; no authenticated data is cached.

## Documentation

- [Demo deployment](docs/STAGING.md)
- [Beginner usability script](docs/USABILITY.md)
- [V2 handback: changes, test results and open items](docs/V2-HANDBACK.md)
