import { Link } from "react-router-dom";
import { ArrowDownCircle, Wallet, TrendingUp, ArrowRight } from "lucide-react";

const BinaryTradingIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <rect x="3" y="8" width="4" height="8" fill="currentColor" className="text-success" rx="0.5" />
    <line x1="5" y1="5" x2="5" y2="8" stroke="currentColor" className="text-success" strokeWidth="1.5" />
    <line x1="5" y1="16" x2="5" y2="19" stroke="currentColor" className="text-success" strokeWidth="1.5" />
    <rect x="10" y="6" width="4" height="10" fill="currentColor" className="text-destructive" rx="0.5" />
    <line x1="12" y1="3" x2="12" y2="6" stroke="currentColor" className="text-destructive" strokeWidth="1.5" />
    <line x1="12" y1="16" x2="12" y2="20" stroke="currentColor" className="text-destructive" strokeWidth="1.5" />
    <rect x="17" y="10" width="4" height="6" fill="currentColor" className="text-success" rx="0.5" />
    <line x1="19" y1="7" x2="19" y2="10" stroke="currentColor" className="text-success" strokeWidth="1.5" />
    <line x1="19" y1="16" x2="19" y2="18" stroke="currentColor" className="text-success" strokeWidth="1.5" />
  </svg>
);

const actions = [
  { title: "Deposit", description: "Fund your account", icon: ArrowDownCircle, href: "/deposit", tone: "primary" },
  { title: "Withdrawal", description: "Pull funds out", icon: Wallet, href: "/withdrawal", tone: "gold" },
  { title: "Binary Trading", description: "Trade 90+ assets", icon: BinaryTradingIcon, href: "/binary-trading", tone: "candles", isCustomIcon: true },
  { title: "Investment Plans", description: "Daily yield tiers", icon: TrendingUp, href: "/investment-plans", tone: "emerald" },
];

export function QuickActions() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {actions.map((a, i) => (
        <Link key={a.title} to={a.href} className="group">
          <div className="prestige-card relative h-full p-5 flex flex-col gap-3 overflow-hidden animate-fade-in" style={{ animationDelay: `${i * 60}ms` }}>
            <div className="flex items-center justify-between">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 ${
                a.tone === "gold" ? "bg-gradient-gold text-accent-foreground shadow-gold" :
                a.tone === "primary" ? "bg-primary/15 text-primary-glow" :
                a.tone === "emerald" ? "bg-gradient-emerald text-accent" :
                "bg-secondary"
              }`}>
                {(a as any).isCustomIcon ? <a.icon className="h-5 w-5" /> : <a.icon className="h-5 w-5" />}
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
            </div>
            <div>
              <h3 className="font-display font-bold text-foreground text-base">{a.title}</h3>
              <p className="text-xs text-muted-foreground mt-1">{a.description}</p>
            </div>
            <div className="gold-divider opacity-30 mt-auto" />
          </div>
        </Link>
      ))}
    </div>
  );
}
