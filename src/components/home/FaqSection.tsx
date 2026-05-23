import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  { q: "How does Vortek generate daily yield?", a: "Yield is generated through a basket of market-neutral strategies — funding-rate arbitrage, on-chain liquidity provision, and structured staking. Returns are paid daily into your investment balance." },
  { q: "Which networks can I deposit on?", a: "USDT, USDC, BUSD, DAI and BNB on BSC (BEP20). All deposits credit instantly upon on-chain confirmation, with the receipt visible inside your transaction history." },
  { q: "Are my withdrawals protected?", a: "Yes. Every withdrawal requires a 4-digit PIN issued by our security desk. Funds are released only after PIN verification and source-balance checks." },
  { q: "Can I trade and invest from the same account?", a: "Absolutely. Your dashboard separates Available, Investment, and Trading balances so you can run a yield plan and an active trading book in parallel." },
  { q: "What support is available?", a: "Real-time chat with our system desk plus an AI assistant that understands your portfolio. We respond within minutes, 24/7." },
];

export function FaqSection() {
  return (
    <section className="container-prestige py-16">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <span className="eyebrow">Frequently asked</span>
          <h2 className="font-display font-bold text-2xl sm:text-3xl mt-2">Answers, before you ask.</h2>
        </div>
        <Accordion type="single" collapsible className="prestige-card divide-y divide-border/40">
          {faqs.map((f, i) => (
            <AccordionItem key={i} value={`f-${i}`} className="border-0 px-5">
              <AccordionTrigger className="text-left font-display font-semibold text-base">{f.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground text-sm leading-relaxed pb-5">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
