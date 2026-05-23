import { Link } from "react-router-dom";
import { Check, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";

const plans = [
  { name: "Starter", min: 700, daily: 15, term: 30, perks: ["Daily 15% return", "Withdraw any time", "Email support"] },
  { name: "Growth", min: 5_000, daily: 15, term: 45, perks: ["Priority withdrawals", "Telegram alerts", "Plan boost"], featured: true },
  { name: "Premier", min: 25_000, daily: 15, term: 60, perks: ["Dedicated desk", "Custom alerts", "PIN by manager"] },
  { name: "Institutional", min: 100_000, daily: 15, term: 90, perks: ["OTC pricing", "On-chain reserves report", "Quarterly review"] },
];

export function PlansPreview() {
  return (
    <section className="container-prestige py-16">
      <div className="flex items-end justify-between mb-8">
        <div>
          <span className="eyebrow">Investment plans</span>
          <h2 className="font-display font-bold text-2xl sm:text-3xl mt-2">Choose your yield tier.</h2>
        </div>
        <Link to="/investment-plans" className="hidden sm:inline text-sm text-accent hover:underline">See all plans →</Link>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {plans.map((p) => (
          <div
            key={p.name}
            className={`prestige-card p-6 flex flex-col ${p.featured ? "border-accent/60 shadow-gold" : ""}`}
          >
            {p.featured && (
              <span className="absolute top-3 right-3 inline-flex items-center gap-1 text-[10px] uppercase tracking-widest font-bold bg-gradient-gold text-accent-foreground px-2 py-0.5 rounded-full">
                <Crown className="h-3 w-3" /> Most popular
              </span>
            )}
            <p className="text-[11px] uppercase tracking-widest text-muted-foreground">{p.name}</p>
            <p className="font-display font-bold text-3xl mt-2 num text-foreground">
              ${p.min.toLocaleString()}<span className="text-sm text-muted-foreground font-normal"> min</span>
            </p>
            <p className="text-sm text-accent font-semibold mt-1 num">{p.daily}% daily · {p.term} days</p>

            <ul className="mt-5 space-y-2 text-sm text-muted-foreground flex-1">
              {p.perks.map((perk) => (
                <li key={perk} className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-success mt-0.5 shrink-0" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>

            <Link to="/investment-plans" className="mt-6">
              <Button
                className={`w-full ${p.featured ? "bg-gradient-gold text-accent-foreground hover:opacity-95" : ""}`}
                variant={p.featured ? "default" : "outline"}
              >
                Start with {p.name}
              </Button>
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
