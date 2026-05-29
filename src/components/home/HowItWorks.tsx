import { UserPlus, Wallet, LineChart, Banknote } from "lucide-react";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { Stagger, StaggerItem } from "@/components/motion/Stagger";
import { Reveal } from "@/components/motion/Reveal";

const steps = [
  { n: 1, icon: UserPlus, title: "Open account", body: "Email verification, KYC-light, and instant onboarding." },
  { n: 2, icon: Wallet, title: "Fund in stablecoins", body: "USDT, USDC, BUSD, DAI or BNB on BSC — credited on confirmation." },
  { n: 3, icon: LineChart, title: "Choose your strategy", body: "Pick a yield plan or trade 90+ assets on the binary terminal." },
  { n: 4, icon: Banknote, title: "Withdraw any time", body: "PIN-protected withdrawals from any of four balance sources." },
];

export function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end 30%"] });
  const lineScale = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <section className="container-prestige py-20">
      <Reveal>
        <div className="text-center mb-12">
          <span className="eyebrow justify-center">How it works</span>
          <h2 className="font-display font-bold text-2xl sm:text-3xl mt-2">
            From sign-up to settlement in four steps.
          </h2>
        </div>
      </Reveal>

      <div ref={ref} className="relative">
        {/* Progress line (desktop) */}
        <div className="hidden lg:block absolute top-16 left-[12.5%] right-[12.5%] h-px bg-border/60 -z-0">
          <motion.div
            style={{ scaleX: lineScale, transformOrigin: "left" }}
            className="h-full bg-gradient-to-r from-primary via-accent to-primary"
          />
        </div>

        <Stagger className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 relative">
          {steps.map((s) => (
            <StaggerItem key={s.n}>
              <div className="prestige-card p-6 h-full relative">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full border border-accent/40 bg-background text-accent font-display font-bold flex items-center justify-center num">
                    {s.n}
                  </span>
                  <s.icon className="h-5 w-5 text-accent" />
                </div>
                <h3 className="font-display font-bold text-lg mt-4 text-foreground">{s.title}</h3>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{s.body}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
