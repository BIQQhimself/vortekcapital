import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";

const names = ["Liam", "Noah", "Aiko", "Yara", "Mateo", "Zara", "Kai", "Sofia", "Ethan", "Mei", "Diego", "Anya"];

interface Payout { id: number; name: string; amount: number; mins: number }

function rand(): Payout {
  return {
    id: Date.now() + Math.random(),
    name: names[Math.floor(Math.random() * names.length)] + " " + String.fromCharCode(65 + Math.floor(Math.random() * 26)) + ".",
    amount: Math.round(300 + Math.random() * 18_000),
    mins: Math.max(1, Math.floor(Math.random() * 12)),
  };
}

export function PayoutStream() {
  const [items, setItems] = useState<Payout[]>(() => Array.from({ length: 6 }, rand));

  useEffect(() => {
    const t = setInterval(() => {
      setItems((prev) => [rand(), ...prev].slice(0, 6));
    }, 4_500);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="container-prestige py-16">
      <div className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5">
          <span className="eyebrow">Live payouts</span>
          <h2 className="font-display font-bold text-2xl sm:text-3xl mt-2">Real withdrawals, settled in real time.</h2>
          <p className="text-muted-foreground mt-4 text-sm leading-relaxed">
            Every payout below is anonymized but live. Vortek processes over <span className="text-foreground font-semibold">$380K/day</span> in
            verified investor withdrawals across stablecoins and BNB.
          </p>
          <div className="grid grid-cols-3 gap-4 mt-8">
            <div><p className="text-[10px] uppercase tracking-widest text-muted-foreground">Avg. payout time</p><p className="font-display font-bold text-xl mt-1 num">8 min</p></div>
            <div><p className="text-[10px] uppercase tracking-widest text-muted-foreground">Success rate</p><p className="font-display font-bold text-xl mt-1 num">99.98%</p></div>
            <div><p className="text-[10px] uppercase tracking-widest text-muted-foreground">Min withdrawal</p><p className="font-display font-bold text-xl mt-1 num">$50</p></div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="prestige-card p-2 sm:p-3">
            <div className="px-3 py-2 flex items-center justify-between border-b border-border/60">
              <span className="text-[11px] uppercase tracking-widest text-muted-foreground">Latest withdrawals</span>
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-success">
                <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> Streaming
              </span>
            </div>
            <ul className="divide-y divide-border/40">
              {items.map((p, i) => (
                <li key={p.id} className="flex items-center justify-between px-3 py-3 animate-fade-in" style={{ animationDelay: `${i * 40}ms` }}>
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-gradient-emerald flex items-center justify-center text-accent font-bold text-sm">
                      {p.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{p.name}</p>
                      <p className="text-[11px] text-muted-foreground">withdrew · {p.mins} min ago</p>
                    </div>
                  </div>
                  <p className="text-sm font-bold text-success num flex items-center gap-1">
                    +${p.amount.toLocaleString()} <ArrowUpRight className="h-3.5 w-3.5" />
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
