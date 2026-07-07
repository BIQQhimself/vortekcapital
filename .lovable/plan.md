
# Vortek — "Aura" Futuristic Polish Plan

Goal: push the platform from "premium fintech" into "cinematic, living terminal" — while keeping the Emerald + Gold identity and not touching business logic.

## 1. Ambient atmosphere (the "aura")

- **Aurora background layer** — a fixed, ultra-slow animated aurora using layered radial gradients + `mix-blend-screen` and a subtle noise texture. Replaces the flat grid on Index and Dashboard.
- **WebGL particle field** (lightweight, `<canvas>` not three.js) behind hero and dashboard header — drifting emerald/gold dust responding to cursor with parallax, throttled + `prefers-reduced-motion` aware.
- **Volumetric light beams** — 2 diagonal gold light shafts behind key CTAs and balance card, animated via CSS `conic-gradient` mask.
- **Grain overlay** — 3% SVG noise fixed layer to kill banding and give filmic texture.

## 2. Glass & depth system

- Upgrade `.prestige-card` to a true **glassmorphism tier**: 1px inner gold hairline, outer emerald bloom, refraction highlight on top edge, subtle 3D tilt on hover (already have `TiltCard` — apply broadly).
- Introduce `--surface-1..3` elevation tokens (already emerald-based) so cards stack with real depth instead of same-color-on-same-color.
- Frosted **glass navbar** on scroll: increases blur + adds a thin gold underline that draws in with `scaleX`.

## 3. Kinetic typography & numerics

- Animated **shimmer sweep** across hero headline once on load (gold gradient masked over Space Grotesk).
- **Split-text reveal** on section headings (letter-by-letter fade+blur in) using existing Reveal primitive.
- All monetary numbers: use `CountUp` + a subtle **digit-roll** effect (like Robinhood) with tabular-nums.
- Live price changes flash micro-highlight (emerald up / rose down) for 400ms.

## 4. Micro-interactions

- **Magnetic** effect extended to all primary CTAs + nav items.
- **Ripple + gold spark** on button press.
- Cursor-follow **spotlight** on cards (radial-gradient masked by mouse position) — the signature "aura" moment.
- Section entrance uses a unified curve `cubic-bezier(0.22, 1, 0.36, 1)` for consistency.

## 5. Live data feel

- Persistent **pulse dots** ("LIVE") with breathing animation next to feeds.
- Ticker strip gains a fading edge mask + variable-speed rows.
- Trading terminal mock: add a **scanning line**, order-book flicker, and idle candle drift so it never looks frozen.
- Balance card gets a **holographic sheen** that slowly sweeps every 8s.

## 6. Cinematic transitions

- Route transitions using a shared overlay wipe (gold sliver → emerald curtain → reveal), 350ms, honoring reduced-motion.
- Modal opens with scale+blur backdrop, closes with inertia.
- Toasts: glass pill with left gold accent bar and slide-up from bottom.

## 7. Sonic layer (opt-in, off by default)

- Extremely subtle UI sounds: tick on trade, soft chime on deposit confirm, muted click on nav. Toggle in Settings, persisted per user, disabled on first visit.

## 8. Iconography & motifs

- Replace generic lucide icons in hero/feature strips with a small set of **custom line-icons** (thin 1.25px, emerald with gold node accents).
- Introduce a repeated **"V" watermark** motif in low-opacity behind large sections as a brand aura.

## 9. Dashboard-specific

- Balance card: convert to a **layered "vault" panel** — animated conic gold ring, live equity sparkline, holographic sheen.
- Quick actions become **floating pill dock** with hover lift + tooltip.
- Add a compact **"market pulse"** strip: top 5 movers with mini sparklines pulled from existing crypto data.

## 10. Performance & accessibility guardrails

- All ambient effects gated by `prefers-reduced-motion` and a global "Cinematic mode" toggle (default on desktop, off on low-end mobile via `navigator.hardwareConcurrency`/`deviceMemory` heuristic).
- Canvas layers render at devicePixelRatio capped to 1.5, pause when tab hidden.
- Keep LCP element (hero headline) static; ambient layers mount after `requestIdleCallback`.

---

## Technical notes

- New files:
  - `src/components/fx/AuroraBackdrop.tsx` (CSS-only, no deps)
  - `src/components/fx/ParticleField.tsx` (canvas)
  - `src/components/fx/GrainOverlay.tsx`
  - `src/components/fx/SpotlightCard.tsx` (wraps children, mouse-tracked radial gradient)
  - `src/components/fx/ShimmerText.tsx`
  - `src/components/fx/DigitRoll.tsx`
  - `src/components/fx/LivePulse.tsx`
  - `src/components/fx/RouteTransition.tsx`
  - `src/hooks/useCinematicMode.ts`
- Token additions in `index.css`: `--surface-1/2/3`, `--gradient-aurora`, `--shadow-bloom`, easing var `--ease-cinematic`.
- Extend `.prestige-card` and add `.glass-tier-2`, `.holo-sheen` utilities.
- No new heavy deps. Reuse existing `framer-motion`, `three`, `@react-three/fiber` already in the project.
- Zero changes to auth, RLS, RPCs, edge functions, or data models.

## Rollout order

1. Tokens + AuroraBackdrop + GrainOverlay + SpotlightCard (foundation).
2. Apply to Index hero, nav, and Dashboard balance card (biggest visual payoff).
3. DigitRoll + LivePulse across balances/tickers.
4. RouteTransition + magnetic/ripple polish.
5. Optional sonic layer + Cinematic mode toggle in Settings.

Want me to build all 10, or trim to a subset (e.g. just 1–4 for a fast "wow" pass)?
