## Vision

Reposition Vortek as a premium crypto investment & trading platform — the visual register of an institutional asset manager (think Bitwise / Fidelity Digital Assets) crossed with the live‑market density of a pro trading terminal. The redesign locks in **Emerald Prestige** (deep emerald + gold on near‑black) and **Space Grotesk / DM Sans** across every surface.

## Design system (locks)

- **Tokens (HSL in `index.css`)**
  - `--background` 160 25% 5%, `--card` 160 22% 8%, `--border` 160 15% 14%
  - `--primary` (emerald) 160 80% 24%, `--primary-glow` 160 70% 38%
  - `--accent` (gold) 44 55% 54%, `--accent-soft` 44 60% 78%
  - `--foreground` 44 30% 96%, `--muted-foreground` 160 10% 65%
  - Gradients: `--gradient-prestige` (emerald → gold), `--gradient-surface` (card → transparent)
  - Shadows: `--shadow-elegant` emerald/20 glow, `--shadow-gold` gold/15 glow
- **Type**: Space Grotesk for display/H1‑H3, DM Sans for body/UI. Tabular‑nums on all numeric.
- **Motion**: framer‑motion. Stagger reveals, count‑up numbers, marquee tickers, hover lift `-translate-y-0.5`, ripple already in `Button`.
- Remove blue/orange "primary blue, accent orange/gold" legacy; **update Core memory** to Emerald + Gold.

## Homepage — magazine market feed

Replace `src/pages/Index.tsx` with a magazine layout:

```text
┌───────────────────── Nav (logo · Markets · Plans · Login · Get Started) ─────────────────────┐
│                                Live ticker strip (BTC ETH SOL …)                              │
├──────────────────────────────────────────┬───────────────────────────────────────────────────┤
│  FEATURED HERO (60%)                     │  SIDE RAIL (40%)                                  │
│  Eyebrow: "Institutional‑grade crypto"   │  • Top movers (live)                              │
│  H1 (Space Grotesk Black, gold accent)   │  • AUM / Users / Payouts counters                 │
│  Sub + dual CTA (Start, View plans)      │  • "As featured in" logo strip                    │
│  Mini live BTC chart card                │                                                   │
├──────────────────────────────────────────┴───────────────────────────────────────────────────┤
│  MARKETS GRID  — 8 asset cards (price · 24h · sparkline)                                     │
├───────────────────────────────────────────────────────────────────────────────────────────────┤
│  WHY VORTEK — 3 editorial cards (Security · 15% Daily · 24/7)                                │
├───────────────────────────────────────────────────────────────────────────────────────────────┤
│  INVESTMENT PLANS preview — 4 tier cards with ROI math                                       │
├───────────────────────────────────────────────────────────────────────────────────────────────┤
│  HOW IT WORKS — 4‑step horizontal flow                                                       │
├───────────────────────────────────────────────────────────────────────────────────────────────┤
│  PROOF — testimonials + payout stream (live "just withdrew $X")                              │
├───────────────────────────────────────────────────────────────────────────────────────────────┤
│  FAQ accordion · Final CTA band · Footer (legal, links, socials, contact)                    │
└───────────────────────────────────────────────────────────────────────────────────────────────┘
```

New components: `LiveTickerStrip`, `FeaturedHero`, `MarketsGrid`, `TrustBar`, `PlansPreview`, `HowItWorks`, `PayoutStream`, `FaqSection`, `SiteFooter`.

## Dashboard

Restructure `src/pages/Dashboard.tsx` into a terminal‑style bento:

- **Row 1**: Greeting + balance hero (existing `BalanceCard` restyled to emerald/gold glass, count‑up, equity sparkline behind number).
- **Row 2 (3 cols)**: Today's P/L · Active investments value · Pending withdrawals.
- **Row 3 (2/3 + 1/3)**: Portfolio allocation donut + 30‑day equity curve | Quick actions stacked.
- **Row 4**: Live Trading Terminal (existing `TradingChart` restyled emerald) full width.
- **Row 5 (2 cols)**: Recent transactions table | Market news / payout stream.
- Top status bar: connection · server time UTC · BTC/ETH mini.

## Other surfaces (visual pass only, no logic changes)

- **AppSidebar / DashboardLayout**: emerald rail, gold active indicator, grouped sections (Trade / Invest / Wallet / Account), collapsible.
- **Deposit / Withdrawal**: two‑column "method left, summary right" with sticky order summary; restyle Web3 connect cards.
- **BinaryTrading**: keep `#131c31` working layout, retheme chrome to emerald/gold accents, tighten spacing.
- **InvestmentPlans / ActiveInvestments**: tiered cards (Starter → Institutional) with gold ribbon on popular; progress rings on active.
- **Transactions / Notifications / Settings / Referrals / Chat / Admin**: token swap + header pattern + empty states.
- **Auth**: split‑screen — left brand panel with looping market visual, right form.

## Cross‑cutting polish

- Replace direct color classes (`text-white`, `bg-black`, blue/orange) with semantic tokens across components.
- Add `SectionHeader`, `StatCard`, `Eyebrow`, `GoldDivider` primitives in `src/components/ui-prestige/`.
- Numbers: `tabular-nums`, count‑up on mount, green/red with arrow chips.
- Empty/loading: skeletons matched to final layout (no spinners).
- SEO on Index: title, meta description, OG, JSON‑LD `Organization` + `FinancialProduct`, single H1, alt text.
- Accessibility: focus rings in gold, AA contrast verified on emerald surfaces.

## Technical notes

- Files to add: `src/components/home/*` (Ticker, FeaturedHero, MarketsGrid, TrustBar, PlansPreview, HowItWorks, PayoutStream, Faq, Footer), `src/components/dashboard/StatTile.tsx`, `PortfolioDonut.tsx`, `EquityCurve.tsx`, `src/components/ui-prestige/*`.
- Files to edit: `src/index.css`, `tailwind.config.ts` (tokens + Space Grotesk/DM Sans via Google Fonts in `index.html`), `src/pages/Index.tsx`, `src/pages/Dashboard.tsx`, `src/components/layout/AppSidebar.tsx`, `DashboardLayout.tsx`, `src/pages/Deposit.tsx`, `Withdrawal.tsx`, `InvestmentPlans.tsx`, `ActiveInvestments.tsx`, `BinaryTrading.tsx`, `Auth.tsx`, `Transactions.tsx`, `Settings.tsx`, `Referrals.tsx`, `Notifications.tsx`, `Admin.tsx`, `BalanceCard.tsx`, `QuickActions.tsx`, `TradingChart.tsx`.
- Memory updates: replace "Primary blue, accent orange/gold" with Emerald Prestige + Space Grotesk/DM Sans; add a `style/prestige-design-system` memory leaf.
- Quietly fix `provider.disconnect is not a function` (guard `disconnect?.()` in Web3 connect components).
- No backend/business‑logic changes; RLS, RPCs, PIN flow untouched.

## Execution order

1. Tokens + fonts + base primitives.
2. Homepage (magazine layout).
3. Sidebar + DashboardLayout shell.
4. Dashboard bento.
5. Deposit / Withdrawal / Plans / Active / Transactions.
6. BinaryTrading retheme, Auth split, Admin polish, Settings/Referrals/Notifications/Chat.
7. SEO, accessibility, memory updates.
