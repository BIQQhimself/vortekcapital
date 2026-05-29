import { ShieldCheck, Lock, Network, Clock, KeyRound, FileCheck2 } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";

const badges = [
  { icon: ShieldCheck, label: "256-bit SSL", sub: "Encrypted end-to-end" },
  { icon: Network, label: "BSC · BEP20", sub: "On-chain settlement" },
  { icon: Lock, label: "Cold custody", sub: "Segregated reserves" },
  { icon: KeyRound, label: "PIN protected", sub: "Withdrawal hardening" },
  { icon: FileCheck2, label: "RLS audited", sub: "Row-level security" },
  { icon: Clock, label: "24/7 desk", sub: "In-app support only" },
];

export function SecurityBadges() {
  return (
    <Reveal as="section" className="container-prestige py-10">
      <div className="prestige-card p-6 md:p-8">
        <div className="flex items-end justify-between flex-wrap gap-2 mb-6">
          <div>
            <span className="eyebrow">Security & compliance</span>
            <h3 className="font-display font-bold text-xl mt-2">Engineered with the rigor of a real exchange.</h3>
          </div>
          <p className="text-xs text-muted-foreground max-w-sm">
            Verifiable on-chain settlement, hardened auth and an in-app-only support model.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {badges.map((b) => (
            <div
              key={b.label}
              className="group rounded-xl border border-border/60 bg-background/40 p-4 transition-all hover:border-accent/50 hover:-translate-y-0.5"
            >
              <b.icon className="h-5 w-5 text-accent transition-transform group-hover:scale-110" />
              <p className="font-display font-bold text-sm mt-3 text-foreground">{b.label}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{b.sub}</p>
            </div>
          ))}
        </div>
      </div>
    </Reveal>
  );
}
