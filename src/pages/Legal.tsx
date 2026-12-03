import { Link, useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/layout/Brand";
import { PublicFooter, PublicNav } from "@/components/layout/PublicChrome";
import { SimulatedTag } from "@/components/common/Primitives";

type Doc = { title: string; intro: string; sections: { heading: string; body: string[] }[] };

const docs: Record<string, Doc> = {
  "/privacy": {
    title: "Privacy notice",
    intro:
      "This notice explains what the Vortek Capital staging build stores, why it stores it, and what testers should not share. It is written for a private testing environment, not a production financial service.",
    sections: [
      {
        heading: "What we store",
        body: [
          "Account details you provide: name, email address, an optional phone number, and a hashed password. Passwords are never stored in plain text.",
          "Session records, invite-code usage, and security events such as sign-in attempts and reauthentication for sensitive actions.",
          "Simulated activity: test deposits and their testnet addresses, withdrawals, binary trades, plan positions, vouchers, support messages and ledger entries.",
          "A withdrawal PIN, stored only as a salted hash. Staff cannot read it, and it is never requested in chat.",
        ],
      },
      {
        heading: "What we do not collect",
        body: [
          "No mainnet wallet keys, no card details, no bank details and no government identity documents.",
          "No advertising identifiers, no third-party analytics scripts and no behavioural tracking pixels.",
          "No real email is sent from this build. Confirmation messages are written to a staging outbox for inspection.",
        ],
      },
      {
        heading: "How long data is kept",
        body: [
          "Staging data is kept until the environment is reset or replaced. A reset removes accounts, balances and activity from the local database.",
          "Screenshots and test notes should contain test data only. Do not upload personal documents or real financial information.",
        ],
      },
      {
        heading: "Your choices",
        body: [
          "Ask the staging lead to reset your test account or remove your data.",
          "Use the Get help flow inside the app for questions about this notice. Do not include your PIN or password in a support message.",
        ],
      },
    ],
  },
  "/terms": {
    title: "Terms of use",
    intro:
      "These terms cover access to the Vortek Capital staging build. By signing in, you agree to use it for testing only and to treat every balance and result as simulated.",
    sections: [
      {
        heading: "Testing purpose",
        body: [
          "The environment exists to evaluate workflows, usability and reliability. It is not a live exchange, broker, custodian, investment adviser or payment service.",
          "Nothing in the app is an offer, solicitation, recommendation or promise of financial return. No real money can be deposited, invested, withdrawn or paid out.",
        ],
      },
      {
        heading: "Your account",
        body: [
          "Access is invite-only. Keep your invite code, password and withdrawal PIN private. Do not share an account between testers.",
          "You are responsible for activity under your account. Report unexpected access through Get help or to the staging lead.",
          "The Super Admin may adjust test balances with a recorded reason, suspend access, or reset the environment.",
        ],
      },
      {
        heading: "Acceptable use",
        body: [
          "Do not attempt to access another tester's records, bypass authorization, disrupt the service, or introduce malicious code.",
          "Do not present simulated balances, results or screenshots as real financial performance.",
          "Do not use the platform for unlawful activity or to test with real funds.",
        ],
      },
      {
        heading: "Availability and changes",
        body: [
          "The build may change, break or be taken offline without notice while it is being tested.",
          "Features described in the app may be incomplete. Where a flow is unavailable, the interface should say so rather than simulate success.",
        ],
      },
      {
        heading: "Liability",
        body: [
          "The staging build is provided as-is for evaluation, without warranties. To the extent permitted by law, Vortek Capital is not liable for losses arising from reliance on simulated data or from use of a test environment.",
          "This is a plain-language staging notice, not a substitute for legal advice or a production customer agreement.",
        ],
      },
    ],
  },
  "/risk": {
    title: "Risk disclosure",
    intro:
      "Binary trading and themed investment plans involve risk. In this build, those risks are simulated — but the interface is designed to show them honestly so testers can evaluate the experience.",
    sections: [
      {
        heading: "Simulated outcomes",
        body: [
          "Binary trades can lose the full stake. Plans can post negative as well as positive simulated entries. Nothing is guaranteed, and past simulated results do not indicate future results.",
          "The 5-second expiry tests use a replay feed, not a live market. Replay prices are labelled simulated and cannot verify a real five-second market outcome.",
        ],
      },
      {
        heading: "Market data limits",
        body: [
          "CoinGecko's free cached quotes are suitable for dashboard context, not for verifying a five-second expiry. Where a feed is missing, closed or stale, new trades are blocked.",
          "If a feed fails during an open trade, settlement pauses. If the price at the actual expiry cannot be verified, the trade is voided and the stake is returned once.",
        ],
      },
      {
        heading: "Plans and liquidity",
        body: [
          "Plan principal is locked for 30 days in private testing. Credited gains are eligible for withdrawal before maturity; the remaining test principal is released at maturity.",
          "Minimums follow a fixed deposit ladder. They are not a yield, an expected return, or a promise of profit.",
        ],
      },
      {
        heading: "Withdrawals",
        body: [
          "Withdrawals are reviewed manually and paid on a test network. Approval and payout confirmation are separate events; a request is not a completed payout.",
          "A withdrawal PIN is required and can be reset only through an authenticated flow. Support never asks for the PIN.",
        ],
      },
      {
        heading: "No real-money service",
        body: [
          "This build does not accept mainnet funds, route live orders, or pay real money. Do not treat any figure, badge or result as evidence of real financial performance.",
        ],
      },
    ],
  },
};

export default function Legal() {
  const { pathname } = useLocation();
  const doc = docs[pathname] ?? docs["/privacy"];
  return (
    <div className="min-h-screen bg-background">
      <PublicNav />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Back to overview
        </Link>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <SimulatedTag label="Staging build" />
          <span className="text-[11px] text-muted-foreground">Last updated 3 December 2026</span>
        </div>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">{doc.title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{doc.intro}</p>
        <nav aria-label="Legal documents" className="mt-6 flex flex-wrap gap-2 border-y border-border py-3">
          {Object.entries(docs).map(([path, entry]) => (
            <Link
              key={path}
              to={path}
              aria-current={path === pathname ? "page" : undefined}
              className={
                path === pathname
                  ? "rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-primary"
                  : "rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
              }
            >
              {entry.title}
            </Link>
          ))}
        </nav>
        <div className="mt-8 space-y-8">
          {doc.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-lg font-semibold">{section.heading}</h2>
              <div className="mt-2 space-y-2">
                {section.body.map((paragraph) => (
                  <p key={paragraph} className="text-sm leading-relaxed text-muted-foreground">
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>
        <div className="mt-10 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Questions about this document? Use <Link to="/support" className="text-primary hover:underline">Get help</Link> inside the app, or contact your
          staging lead. Never send your password or withdrawal PIN.
        </div>
        <div className="mt-8">
          <Brand />
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
