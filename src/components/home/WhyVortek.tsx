import { ShieldCheck, Zap, Headphones, LineChart, Lock, Wallet } from "lucide-react";
import { Stagger, StaggerItem } from "@/components/motion/Stagger";
import { Reveal } from "@/components/motion/Reveal";
import { TiltCard } from "@/components/three/TiltCard";

const items = [
  { icon: ShieldCheck, title: "Bank-grade custody", body: "Segregated wallets, on-chain proof of reserves, and 4-digit withdrawal PIN protection." },
  { icon: LineChart, title: "Daily yield", body: "Structured plans engineered for consistent daily returns — starting from $700." },
  { icon: Zap, title: "Pro trading terminal", body: "90+ assets via Finnhub-grade live feeds. Sub-second execution on binary options." },
  { icon: Wallet, title: "Multi-asset deposits", body: "USDT, USDC, BUSD, DAI, ETH and BNB on BSC — settled instantly with on-chain proof." },
  { icon: Lock, title: "Verified withdrawals", body: "PIN-protected, multi-source withdrawals with full activity logging." },
  { icon: Headphones, title: "24/7 desk", body: "Real-time chat with our system desk plus an AI co-pilot trained on your portfolio." },
];

export function WhyVortek() {
  return (
    <section className="container-prestige py-20">
      <Reveal>
        <div className="flex items-end justify-between mb-8">
          <div>
            <span className="eyebrow">Why Vortek</span>
            <h2 className="font-display font-bold text-2xl sm:text-3xl mt-2">
              Built for the people who take crypto seriously.
            </h2>
          </div>
        </div>
      </Reveal>
      <Stagger className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4" stagger={0.06}>
        {items.map((it) => (
          <StaggerItem key={it.title}>
            <TiltCard max={5}>
              <div className="prestige-card p-6 h-full">
                <div className="w-11 h-11 rounded-xl bg-gradient-gold text-accent-foreground flex items-center justify-center shadow-gold">
                  <it.icon className="h-5 w-5" />
                </div>
                <h3 className="font-display font-bold text-lg mt-4 text-foreground">{it.title}</h3>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{it.body}</p>
              </div>
            </TiltCard>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}
