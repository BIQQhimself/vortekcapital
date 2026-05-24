import { Link } from "react-router-dom";
import vortekLogo from "@/assets/vortek-logo.jpeg";
import { MessageCircle, ShieldCheck } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60 mt-16 bg-card/40 backdrop-blur-xl">
      <div className="container-prestige py-12 grid md:grid-cols-4 gap-10">
        <div>
          <div className="flex items-center gap-3">
            <img src={vortekLogo} alt="Vortek" className="w-11 h-11 rounded-xl object-cover" />
            <div>
              <p className="font-display font-bold text-lg leading-none tracking-tight">
                <span className="text-primary-glow">VOR</span><span className="text-accent">TEK</span>
              </p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Capital</p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-4 leading-relaxed">
            Institutional-grade crypto investment, daily yield and a pro trading terminal — all from one verified account.
          </p>
        </div>

        <FooterCol title="Platform" links={[
          ["Investment plans", "/investment-plans"],
          ["Binary trading", "/binary-trading"],
          ["Deposit", "/deposit"],
          ["Withdrawal", "/withdrawal"],
        ]} />

        <FooterCol title="Account" links={[
          ["Get started", "/auth"],
          ["Dashboard", "/dashboard"],
          ["Referrals", "/referrals"],
          ["Settings", "/settings"],
        ]} />

        <div>
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Support desk</p>
          <Link to="/chat" className="flex items-center gap-2 mt-3 text-sm text-foreground hover:text-accent transition-colors">
            <MessageCircle className="h-4 w-4 text-accent" /> Open live support chat
          </Link>
          <Link to="/ai-chat" className="flex items-center gap-2 mt-2 text-sm text-foreground hover:text-accent transition-colors">
            <ShieldCheck className="h-4 w-4 text-accent" /> Vortek AI assistant · 24/7
          </Link>
          <p className="text-[11px] text-muted-foreground mt-4 leading-relaxed">
            All disputes, KYC and withdrawals are handled exclusively in-app. Vortek never operates on WhatsApp, Telegram, email or any third-party channel.
          </p>
        </div>
      </div>
      <div className="border-t border-border/60">
        <div className="container-prestige py-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <p>© {new Date().getFullYear()} Vortek Capital. All rights reserved.</p>
          <p>Built for institutional precision · Available worldwide</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-widest text-muted-foreground">{title}</p>
      <ul className="mt-3 space-y-2">
        {links.map(([label, href]) => (
          <li key={href}>
            <Link to={href} className="text-sm text-foreground/85 hover:text-accent transition-colors">{label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
