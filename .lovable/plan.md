# Vortek Capital — Premium Platform Redesign

Goal: elevate Vortek from "AI-generated site" to a polished financial SaaS (TradingView / IBKR / Robinhood Pro feel), keeping the Emerald + Gold palette. Add cinematic scroll-triggered motion and tasteful 3D — without sacrificing performance on mobile.

## 1. Motion + scroll foundation
- Add `framer-motion` and `lenis` (smooth scroll, with `prefers-reduced-motion` opt-out and disabled on touch where it would feel laggy).
- Create reusable primitives in `src/components/motion/`:
  - `Reveal` — fade + slide on enter (IntersectionObserver via `whileInView`).
  - `Stagger` / `StaggerItem` — row/card list reveals.
  - `Parallax` — translateY based on scroll progress for background layers.
  - `CountUp` — animated numeric counters for stats.
  - `MagneticButton` — subtle pointer-follow on CTAs.
- Global `SmoothScrollProvider` wrapping the public site (not dashboard, to avoid breaking sticky/realtime UI).

## 2. 3D layer (lightweight, lazy)
- Add `@react-three/fiber@^8.18` + `@react-three/drei@^9.122` + `three@^0.160` (versions pinned per Lovable Vite guidance).
- New `src/components/three/`:
  - `HeroScene` — floating Vortek logo coin (extruded "V" or coin mesh) with environment lighting, slow auto-rotate, mouse parallax, and scroll-driven zoom/tilt.
  - `FloatingAssets` — drifting BTC/ETH/USDT coin tokens around the hero.
  - `TiltCard` — generic 3D tilt wrapper used on market and plan cards.
- All `<Canvas>` components dynamically imported with `React.lazy` + `Suspense` and gated by `IntersectionObserver` so they don't run off-screen. `frameloop="demand"` on secondary scenes.

## 3. Homepage (`/`) cinematic rebuild
Sticky glass nav (already in place) gets a scroll-shrink + border-glow on scroll.
Sections, top to bottom:
1. **Cinematic hero** — animated headline (word-by-word reveal), gradient eyebrow, magnetic CTA, animated BTC ticker card, 3D hero scene on the right with floating coins. Background: subtle aurora gradient + grid + parallax orbs.
2. **Live ticker strip** — marquee already exists, polish with edge fades and pause-on-hover.
3. **Trust strip** — count-up stats (AUM, investors, payouts) animate on view.
4. **Live Markets dashboard** — table-style grid; rows stagger-fade from below, mini sparkline draws on reveal, row hover lifts with gold edge. Filters chips at top (All / Crypto / FX / Stocks — visual only).
5. **Portfolio preview** — mocked portfolio card with animated donut + area chart (Recharts) that draw on view.
6. **Trading terminal mockup** — exchange-style chart + order book + recent trades; rows populate with stagger; pulsing "LIVE" pill.
7. **Why Vortek** — feature cards with `TiltCard`.
8. **How it works** — 3-step rail with scroll-linked progress line.
9. **Payout stream** — existing ticker, polished.
10. **FAQ** — accordion with reveal.
11. **Final CTA** — full-bleed prestige panel with parallax glow.
12. **Footer** — add security/compliance badge row (SSL, BEP20, On-chain reserves, 24/7 desk) with subtle hover glow.

## 4. Dashboard polish (no logic changes)
- Wrap key blocks in `Reveal` for first-paint elegance.
- `TradingChart` gets: scroll-into-view animation for the price line, subtle scanline overlay already exists — keep, add a "LIVE" pulse and order-book mini panel beside the chart (visual only) for production-platform feel.
- Stat tiles get `CountUp` numbers.

## 5. Other surfaces (light touch)
- Auth, Deposit, Withdrawal, Plans, Binary, Admin: wrap headers/cards in `Reveal` so navigation feels alive. No structural changes — Emerald + Gold tokens stay as-is.

## 6. Performance + accessibility
- All motion respects `prefers-reduced-motion`.
- 3D canvases: `dpr={[1, 1.5]}`, `frameloop="demand"` where possible, suspended when off-screen.
- Lenis disabled on `/dashboard/*` and admin routes (sticky + realtime safety).
- Lazy-load `three`/`@react-three/*` chunks so initial JS for non-3D users stays small.
- Verify build passes; spot-check homepage scroll + dashboard.

## Technical notes
- New deps: `framer-motion`, `lenis`, `three@^0.160`, `@react-three/fiber@^8.18`, `@react-three/drei@^9.122`.
- New files:
  - `src/components/motion/{Reveal,Stagger,Parallax,CountUp,MagneticButton,SmoothScrollProvider}.tsx`
  - `src/components/three/{HeroScene,FloatingAssets,TiltCard}.tsx`
  - `src/components/home/{LiveMarketsTable,PortfolioPreview,TradingTerminalMock,SecurityBadges}.tsx`
- Edited: `src/pages/Index.tsx`, `src/components/home/FeaturedHero.tsx`, `src/components/home/SiteFooter.tsx`, `src/components/home/MarketsGrid.tsx`, `src/components/home/HowItWorks.tsx`, `src/pages/Dashboard.tsx`, `src/components/dashboard/TradingChart.tsx`, `src/App.tsx` (provider wiring).
- No DB / auth / RLS changes — UI only.

## Out of scope
- Backend, auth, RLS, admin logic — untouched.
- No new investment / trading features.
