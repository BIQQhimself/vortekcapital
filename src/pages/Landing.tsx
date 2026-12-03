import { Link } from "react-router-dom";
import { ArrowRight, CandlestickChart, CheckCircle2, Layers, ShieldCheck, Wallet } from "lucide-react";
import { Brand } from "@/components/layout/Brand";
import { Button } from "@/components/ui/button";
import { SimulatedTag } from "@/components/common/Primitives";

const pillars = [
  {
    icon: Wallet,
    title: "Testnet deposits",
    body: "BTC, USDT on TRON and SOL get a unique test address per request. Payments are matched, priced once and credited after review.",
  },
  {
    icon: CandlestickChart,
    title: "Server-settled trading",
    body: "Charts, expiries and settlement are calculated on the server. Expiries from 5 seconds run on a clearly labelled replay feed.",
  },
  {
    icon: Layers,
    title: "17 themed plans",
    body: "Compare themes, minimums, term and risk. Simulated results post every 24 hours and can be positive or negative.",
  },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Brand />
          <div className="flex items-center gap-2">
            <Link to="/auth" className="hidden text-sm text-muted-foreground hover:text-foreground sm:block">
              Sign in
            </Link>
            <Button asChild size="sm">
              <Link to="/auth">
                Enter staging <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="surface-grid border-b border-border">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:py-24 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-warning/30 bg-warning/10 px-3 py-1 text-[11px] font-medium text-warning">
                <span className="h-1.5 w-1.5 rounded-full bg-warning" aria-hidden />
                Private staging · invite only · simulated funds
              </div>
              <h1 className="max-w-2xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
                A calmer exchange workspace, built for clarity first.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
                Vortek Capital brings market quotes, binary trades, themed plans and test deposits into one aligned workspace. Every balance in this
                build is simulated, and every price is labelled with its source and timestamp.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <Link to="/auth">
                    Sign in to staging <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <a href="#what-is-simulated">What is simulated?</a>
                </Button>
              </div>
              <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-border pt-6">
                {[
                  { label: "Deposit coins", value: "3" },
                  { label: "Plan concepts", value: "17" },
                  { label: "Fastest expiry", value: "5s" },
                ].map((item) => (
                  <div key={item.label}>
                    <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">{item.label}</dt>
                    <dd className="figure mt-1 text-2xl font-semibold">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="panel relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <p className="eyebrow">Workspace preview</p>
                <SimulatedTag label="Test data" />
              </div>
              <div className="space-y-4 p-4">
                <div>
                  <p className="muted-label">Available test balance</p>
                  <p className="figure mt-1 text-3xl font-semibold">$2,500.00</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ["BTC", "$59,520.00", "+1.24%"],
                    ["ETH", "$1,667.30", "−0.42%"],
                    ["SOL", "$71.30", "+2.10%"],
                    ["USDT", "$1.00", "0.00%"],
                  ].map(([symbol, price, change]) => (
                    <div key={symbol} className="rounded-lg border border-border bg-surface px-3 py-2">
                      <p className="text-xs font-semibold">{symbol}</p>
                      <p className="figure text-[11px] text-muted-foreground">{price}</p>
                      <p className={`figure text-[11px] ${change.startsWith("−") ? "text-down" : "text-up"}`}>{change}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-lg border border-border bg-surface p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Open position</span>
                    <span className="text-primary">Active</span>
                  </div>
                  <p className="mt-1 text-sm font-medium">Neural Compute Frontier</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full w-1/3 rounded-full bg-primary" />
                  </div>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">Day 10 of 30 · simulated results post daily</p>
                </div>
                <p className="text-[10px] leading-relaxed text-muted-foreground">
                  Illustrative layout with placeholder figures. Live quotes appear after sign-in and always show source and timestamp.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-semibold tracking-tight">Built around the flows testers actually use</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {pillars.map((pillar) => (
              <div key={pillar.title} className="panel p-5">
                <pillar.icon className="h-5 w-5 text-primary" aria-hidden />
                <h3 className="mt-3 text-sm font-semibold">{pillar.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{pillar.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="what-is-simulated" className="border-y border-border bg-surface/50">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 lg:grid-cols-2">
            <div>
              <p className="eyebrow">Plain-language disclosure</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">What is simulated in this build</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                This is a private testing environment. Nothing here moves real money, and no live orders are sent to any venue.
              </p>
            </div>
            <ul className="space-y-3">
              {[
                "Balances are test credits. Deposits arrive on test networks only.",
                "Withdrawals are reviewed manually and paid on TRON Nile testnet.",
                "Plan results are generated by a transparent simulated scenario, not market performance.",
                "Crypto dashboard prices come from CoinGecko and carry a timestamp. Replay prices are labelled simulated.",
                "Email is captured in a staging outbox and never sent to a real inbox.",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="panel flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 text-primary" aria-hidden />
              <div>
                <h2 className="text-base font-semibold">Invite-only staging</h2>
                <p className="mt-1 text-sm text-muted-foreground">Accounts are created with a single-use invite code issued by the staging lead.</p>
              </div>
            </div>
            <Button asChild>
              <Link to="/auth">
                Sign in <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Vortek Capital. Private staging build.</p>
          <p>Not a live exchange. No real funds, payouts or market execution.</p>
        </div>
      </footer>
    </div>
  );
}
