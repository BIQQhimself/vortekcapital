# Vortek Capital 2.0 — handback

Branch: merged to `main` from `vortek-capital-v2-redesign` (based on `staging-exchange-platform`, commit `f66c559`).
Status: reviewable local build. Not merged, not deployed to production, no customer email sent.

## What changed

- **Design system** — new graphite/platinum palette with an electric-blue accent, Space Grotesk display
  type, tabular figures for money, and a light theme. Brand symbol, wordmark and PWA icons are original.
- **Public site** — new landing page with an interactive terminal preview, source-labelled market
  quotes, plan minimum ladder, simulation disclosure, FAQ, privacy/terms/risk pages, and a footer.
- **Auth** — split-panel sign-in and invite registration with field validation, password visibility,
  session-expired notice, and distinct test ids for automation.
- **Dashboard** — Standard and Professional modes with a persisted choice. Professional adds an
  allocation donut, exposure, utilisation and a denser activity table, plus widget visibility toggles.
- **Wallet** — new `/wallet` page: available/reserved/locked/pending summary, funding actions and
  recent movements.
- **Binary trading** — chart-first mobile layout with a sticky Up/Down bar, fullscreen chart, crosshair
  and OHLC tooltip, clearer stake/payout/loss summary. Server settlement is unchanged.
- **Plans** — editorial cards with licensed photography and fallbacks, theme chips, result counts,
  clearer compare view, and the same fixed minimum ladder.
- **Activity** — searchable, counted filters, mobile cards, richer receipt dialog with status meaning
  and copyable references.
- **Support** — topic cards for deposits, withdrawals, PIN setup and more; private PIN-safety copy;
  conversation history unchanged.
- **Admin** — scrollable mobile tabs, mobile card queues for deposits and withdrawals, wrapped desktop
  tabs, admin-specific sidebar, and the existing queues, users, vouchers, market data, outbox, audit
  and test clock.
- **PWA** — static manifest, install instructions card in Settings, no service worker registration and
  no offline financial actions. Legacy `public/sw.js` stays cleanup-only for this release.
- **Server** — `/api/market/quotes` is now readable without a session (cached public quotes only), and
  successful sign-ins no longer consume the failed-attempt budget. Failed attempts are still limited.
- **Main-branch QA** — fixed a mobile grid overflow on admin vouchers, corrected the landing FAQ PIN
  length, made the sign-in form title the page `h1`, and upgraded React Router and Vite to clear all
  npm audit advisories.

## Setup

```sh
cd /workspace/project/repo
npm ci
npm run db:reset
npm run build
PORT=12001 node server/index.ts
```

Open http://localhost:12001. Seeded accounts are in the README; change them before sharing a demo URL. For open demo deployment steps see [STAGING.md](./STAGING.md).

## Verification performed

- `npm run lint` — 0 errors, 6 pre-existing fast-refresh warnings.
- `npm run build` — typecheck and production build pass.
- `npm test` — 22 backend integration tests pass, including open registration, the production
  admin-password guard, public quote labelling and failed-attempt budgeting.
- `npx playwright test` — 44 end-to-end tests pass across desktop (1440×900) and Pixel 7, covering
  open registration, sign-in, isolation, deposits, approvals, withdrawals and PIN, vouchers, trades, plans, support,
  admin queues, dashboard modes, wallet, fullscreen chart, theme persistence, mobile More sheet and
  public quotes, mobile public-page fit, admin voucher fit and manifest assets.
- `npm audit` — 0 known vulnerabilities after upgrading React Router to 7.18.7 and Vite to 8.4.1.
- Horizontal overflow measured at 390, 768 and 1440 widths: 0 px on all checked pages.
- Screenshots: `artifacts/after/` (landing, auth, dashboard, trading, plans, wallet, deposit,
  withdrawal, activity, positions, support, settings, admin queues — desktop and mobile).

## Not verified in this build

- Real chain watchers, mainnet deposits, real payouts or live order routing (deliberately out of scope).
- Non-crypto feeds: disabled until a provider key is configured; symbol mapping is untested against a
  live vendor.
- Email delivery: confirmations are only captured in the demo outbox.
- Installed-PWA behaviour on physical iOS/Android devices; only browser-level install affordances and
  manifest validation were exercised.
- Long-run soak, load and accessibility audits with assistive technology beyond automated checks.
- Independent beginner usability sessions; the script in [USABILITY.md](./USABILITY.md) is ready but no
  members signed up.
