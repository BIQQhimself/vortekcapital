import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  BarChart3,
  CheckCircle2,
  CircleHelp,
  Database,
  Gauge,
  KeyRound,
  Layers,
  LockKeyhole,
  Radar,
  ServerCog,
  ShieldCheck,
  Sparkles,
  Timer,
  Wallet,
} from "lucide-react";
import { api } from "@/lib/api";
import type { Quote } from "@/lib/types";
import { PublicFooter, PublicNav } from "@/components/layout/PublicChrome";
import { TerminalPreview } from "@/components/marketing/TerminalPreview";
import { Button } from "@/components/ui/button";
import { ChangeBadge, Freshness, SimulatedTag } from "@/components/common/Primitives";
import { price } from "@/lib/format";

const features = [
  {
    icon: Radar,
    title: "Quotes with provenance",
    body: "Crypto prices come from CoinGecko, batched and cached server-side. Every figure shows its source and age. Replay prices are labelled simulated.",
  },
  {
    icon: ServerCog,
    title: "Server-decided settlement",
    body: "Expiry, price checks and payouts are calculated by the API. A client-supplied price is never trusted, and an unverifiable expiry voids the trade.",
  },
  {
    icon: Wallet,
    title: "Testnet deposits",
    body: "BTC, USDT on TRON and SOL each get a unique test address per request. Matched payments are held as Pending until reviewed.",
  },
  {
    icon: Layers,
    title: "17 themed plans",
    body: "Compare themes, minimums, terms and risk. Minimums follow a fixed ladder, not a yield. Daily simulated entries can gain or lose.",
  },
  {
    icon: KeyRound,
    title: "Private withdrawal PIN",
    body: "Choose your PIN inside an authenticated flow. Support can start a reset but never sees or collects the PIN.",
  },
  {
    icon: CircleHelp,
    title: "One clear help path",
    body: "A single Get help entry point with deposit, withdrawal and PIN topics, plus a shared admin inbox with unread state.",
  },
];

const steps = [
  { n: "01", title: "Fund with test credits", body: "Request a testnet address, or redeem a single-use voucher from the staging lead." },
  { n: "02", title: "Try a trade or a plan", body: "Use a labelled live quote, or the clearly marked replay feed for 5-second expiry tests." },
  { n: "03", title: "Review every entry", body: "Balances, reserves and settlements are written to an auditable ledger you can inspect." },
];

const planPreview = [
  { n: 1, name: "Neural Compute Frontier", theme: "AI", risk: "Very high" },
  { n: 4, name: "Semiconductor Cycle", theme: "Technology", risk: "High" },
  { n: 8, name: "Bitcoin Treasury Strategy", theme: "Crypto", risk: "Very high" },
];

const ladderMinimum = (n: number) => Math.round(500 * Math.pow(1.119, n - 1) * 100) / 100;

const faqs = [
  {
    q: "Is any of this real money?",
    a: "No. This is a private staging build. Balances are test credits, deposits arrive on test networks, and payouts are simulated. No mainnet funds can enter or leave, and no live orders are routed.",
  },
  {
    q: "Which prices are real?",
    a: "Crypto dashboard quotes come from CoinGecko's free API and carry a source and timestamp. The 5-second replay feed is simulated and labelled. Non-crypto feeds stay disabled until the Super Admin configures a provider.",
  },
  {
    q: "How do investment plans work in testing?",
    a: "Each plan locks its test principal for 30 days. A transparent simulated scenario posts a performance entry every 24 hours, which can be positive or negative. Credited gains can be withdrawn before maturity; the remaining principal is released at maturity.",
  },
  {
    q: "Do I need a withdrawal PIN?",
    a: "Yes. You choose a 4–8 digit PIN privately in Settings. Support can start a reset, but staff never see or collect your PIN, and there is no deposit required to unlock a withdrawal.",
  },
  {
    q: "Can I install it on my phone?",
    a: "Yes, where the browser supports installation. The app uses a static manifest and does not cache authenticated financial data or enable offline financial actions.",
  },
  {
    q: "How do I get access?",
    a: "Access is invite-only. The staging lead issues a single-use invite code, and the Super Admin can create vouchers for test credits.",
  },
];

function SectionHeading({ eyebrow, title, body }: { eyebrow: string; title: string; body?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
      {body ? <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{body}</p> : null}
    </div>
  );
}

export default function Landing() {
  const quotes = useQuery({
    queryKey: ["public-quotes"],
    queryFn: () => api.get<{ quotes: Quote[] }>("/api/market/quotes?symbols=BTC,ETH,SOL,XRP,DOGE,LINK"),
    staleTime: 30_000,
    retry: 1,
  });
  const topQuote = quotes.data?.quotes.find((quote) => quote.fetchedAt);

  return (
    <div className="min-h-screen bg-background">
      <PublicNav />
      <main>
        <section className="relative overflow-hidden border-b border-border">
          <div className="pointer-events-none absolute inset-0 surface-grid opacity-60" aria-hidden />
          <div className="pointer-events-none absolute -left-40 top-10 h-96 w-96 rounded-full bg-primary/10 blur-3xl" aria-hidden />
          <div className="pointer-events-none absolute -right-24 top-40 h-80 w-80 rounded-full bg-[hsl(var(--platinum))]/5 blur-3xl" aria-hidden />
          <div className="relative mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div>
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-[11px] text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />
                Invite-only simulation environment
                <span className="text-border" aria-hidden>|</span>
                <span className="text-platinum">Test credits only</span>
              </div>
              <h1 className="mt-5 max-w-xl break-words text-[2.1rem] font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
                Clarity for every <span className="platinum-text">market decision.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
                Intelligence. Precision. Performance. Vortek Capital brings market quotes, binary trades, themed plans and testnet deposits into one
                disciplined workspace — with simulated balances, labelled data and server-decided settlement.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="blue-glow">
                  <Link to="/auth">
                    Enter staging <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <a href="#simulation">See what is simulated</a>
                </Button>
              </div>
              <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden /> No real funds</span>
                <span className="inline-flex items-center gap-1.5"><Timer className="h-3.5 w-3.5 text-primary" aria-hidden /> 5s replay expiry</span>
                <span className="inline-flex items-center gap-1.5"><Database className="h-3.5 w-3.5 text-platinum" aria-hidden /> Auditable ledger</span>
              </p>
              <dl className="mt-9 grid max-w-lg grid-cols-3 gap-4 border-t border-border pt-5">
                {[
                  { label: "Deposit networks", value: "3" },
                  { label: "Plan concepts", value: "17" },
                  { label: "Settlement", value: "Server" },
                ].map((item) => (
                  <div key={item.label}>
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{item.label}</dt>
                    <dd className="figure mt-1 text-xl font-semibold">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="lg:pl-4">
              <TerminalPreview />
            </div>
          </div>
        </section>

        <section id="markets" className="border-b border-border bg-surface/40">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <SectionHeading eyebrow="Market context" title="Market context, not market promises." body="A watchlist of genuine crypto quotes, with the source and age attached. No fabricated tickers, volumes or payouts." />
              <Link to="/auth" className="text-sm font-medium text-primary hover:underline">
                Open the workspace <ArrowUpRight className="ml-1 inline h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {quotes.isLoading
                ? Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-[74px] animate-shimmer rounded-lg border border-border" aria-hidden />)
                : null}
              {quotes.data?.quotes.map((quote) => (
                <div key={quote.symbol} className="rounded-lg border border-border bg-card px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold">{quote.symbol}</p>
                    {quote.simulated ? <span className="text-[9px] uppercase text-warning">sim</span> : <span className="text-[9px] uppercase tracking-wider text-muted-foreground">CoinGecko</span>}
                  </div>
                  <p className="figure mt-1 text-sm">{quote.price !== null ? `$${price(quote.price)}` : "—"}</p>
                  {quote.changePct != null ? <div className="mt-1"><ChangeBadge value={quote.changePct} /></div> : null}
                </div>
              ))}
              {quotes.isError ? (
                <div className="col-span-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground sm:col-span-3 lg:col-span-6">
                  Quotes are unavailable right now. No substitute prices are shown. Sign in to retry.
                </div>
              ) : null}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              <Freshness source={topQuote?.source} fetchedAt={topQuote?.fetchedAt} stale={topQuote?.stale} />
              <span aria-hidden>·</span>
              <span>Free CoinGecko tier, batched and cached server-side.</span>
              <span aria-hidden>·</span>
              <span>Non-crypto feeds are disabled until configured.</span>
            </div>
          </div>
        </section>

        <section id="platform" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <SectionHeading eyebrow="The platform" title="Everything a tester needs. Nothing that pretends." body="Each flow is built to show its state plainly — including when a feed is stale, a deposit is pending, or a payout is not yet confirmed." />
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <div key={feature.title} className="panel tile-hover p-5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-primary/25 bg-primary/10">
                  <feature.icon className="h-4 w-4 text-primary" aria-hidden />
                </span>
                <h3 className="mt-4 text-sm font-semibold">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-surface/40">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <SectionHeading eyebrow="How testing works" title="Three steps, no guesswork." body="The workspace is designed for first-time testers. Every action explains what will happen before you confirm it." />
              <Button asChild variant="outline" className="mt-6">
                <Link to="/auth">Start with test credits <ArrowRight className="ml-2 h-4 w-4" aria-hidden /></Link>
              </Button>
            </div>
            <ol className="space-y-3">
              {steps.map((step) => (
                <li key={step.n} className="flex gap-4 rounded-xl border border-border bg-card p-4">
                  <span className="font-display text-lg font-semibold text-primary">{step.n}</span>
                  <div>
                    <h3 className="text-sm font-semibold">{step.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="plans" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading eyebrow="Investment plans" title="Seventeen concepts. One honest ladder." body="Minimums follow 500 × 1.119^(n−1), rounded once to cents. That is a minimum-deposit ladder, not a return rate." />
            <Link to="/auth" className="text-sm font-medium text-primary hover:underline">
              Compare all plans <ArrowUpRight className="ml-1 inline h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
          <div className="mt-8 grid gap-3 md:grid-cols-3">
            {planPreview.map((plan) => (
              <div key={plan.name} className="panel tile-hover overflow-hidden">
                <div className="relative h-28 overflow-hidden border-b border-border bg-surface">
                  <div className="absolute inset-0 surface-grid opacity-70" aria-hidden />
                  <div className="absolute inset-0 bg-gradient-to-tr from-primary/15 via-transparent to-[hsl(var(--platinum))]/10" aria-hidden />
                  <span className="absolute left-3 top-3 rounded-full border border-border bg-background/70 px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                    {plan.theme}
                  </span>
                  <Sparkles className="absolute bottom-3 right-3 h-5 w-5 text-platinum/70" aria-hidden />
                </div>
                <div className="p-4">
                  <h3 className="text-sm font-semibold">{plan.name}</h3>
                  <div className="mt-3 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Minimum</p>
                      <p className="figure text-lg font-semibold">${ladderMinimum(plan.n).toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Risk</p>
                      <p className="text-xs font-medium">{plan.risk}</p>
                    </div>
                  </div>
                  <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <LockKeyhole className="h-3 w-3" aria-hidden /> 30-day test lock · simulated daily entries
                  </p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
            Plan imagery inside the app is licensed photography, labelled illustrative. It does not imply ownership, endorsement or real performance.
          </p>
        </section>

        <section id="security" className="border-y border-border bg-surface/40">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <SectionHeading eyebrow="Security and integrity" title="Financial rules enforced on the server." body="The browser is a view. It cannot mint balances, approve deposits, confirm payouts or settle a trade." />
              <div className="mt-6 flex flex-wrap gap-2">
                {["HttpOnly sessions", "Server-side settlement", "Idempotent approvals", "Audited adjustments"].map((item) => (
                  <span key={item} className="rounded-full border border-border bg-card px-2.5 py-1 text-[11px] text-muted-foreground">
                    {item}
                  </span>
                ))}
              </div>
            </div>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {[
                { icon: LockKeyhole, text: "Balances change only through server-authorized ledger entries." },
                { icon: BadgeCheck, text: "Deposits are matched on network, destination, asset, amount and evidence." },
                { icon: Gauge, text: "USD value locks at first verification; a missing quote holds the deposit for review." },
                { icon: Banknote, text: "Withdrawals reserve once, release on decline, and confirm payout separately." },
                { icon: BarChart3, text: "Plan posting and maturity are safe to retry without double credits." },
                { icon: ShieldCheck, text: "Sensitive admin actions require fresh reauthentication and are logged." },
              ].map((item) => (
                <li key={item.text} className="flex gap-3 rounded-lg border border-border bg-card px-3.5 py-3">
                  <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <span className="text-sm leading-relaxed text-muted-foreground">{item.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="simulation" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="rounded-2xl border border-warning/25 bg-warning/[0.06] p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2">
              <SimulatedTag label="Read before testing" />
              <h2 className="font-display text-xl font-semibold sm:text-2xl">What is simulated — and what is real</h2>
            </div>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
              Vortek Capital is a private testing environment. Please read this before you take part. Nothing here is an offer, a solicitation, or a
              promise of returns.
            </p>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-border bg-card p-4">
                <h3 className="text-sm font-semibold text-warning">Simulated</h3>
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  {["Every USD balance, reserve and payout.", "Deposits and withdrawals on test networks only.", "Binary trade outcomes and plan performance entries.", "Email confirmations, captured in a staging outbox."].map((item) => (
                    <li key={item} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-warning" aria-hidden />{item}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <h3 className="text-sm font-semibold text-success">Real</h3>
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  {["CoinGecko crypto quotes, with source and timestamp.", "Session security, permissions and audit records.", "Your withdrawal PIN is private and never shared with staff.", "Plan imagery is licensed and labelled illustrative."].map((item) => (
                    <li key={item} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden />{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section id="faq" className="border-y border-border bg-surface/40">
          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
            <SectionHeading eyebrow="Questions" title="Straight answers." />
            <div className="mt-6 divide-y divide-border rounded-xl border border-border bg-card">
              {faqs.map((faq) => (
                <details key={faq.q} className="group px-4 py-3.5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium">
                    {faq.q}
                    <span className="text-muted-foreground transition-transform group-open:rotate-45" aria-hidden>+</span>
                  </summary>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 sm:p-10">
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-primary/10 blur-3xl" aria-hidden />
            <div className="relative flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
              <div>
                <p className="eyebrow">Invite-only staging</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight">Test the workflow before you trust it.</h2>
                <p className="mt-2 max-w-xl text-sm text-muted-foreground">Use the invite code from your staging lead. Balances start empty until test credits or a voucher are added.</p>
              </div>
              <Button asChild size="lg" className="blue-glow shrink-0">
                <Link to="/auth">Enter staging <ArrowRight className="ml-2 h-4 w-4" aria-hidden /></Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
