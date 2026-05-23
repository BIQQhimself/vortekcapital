import { Link } from "react-router-dom";
import vortekLogo from "@/assets/vortek-logo.jpeg";
import { Mail, MessageCircle } from "lucide-react";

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
          <a href="mailto:elementraproinvestment@gmail.com" className="flex items-center gap-2 mt-3 text-sm text-foreground hover:text-accent transition-colors">
            <Mail className="h-4 w-4 text-accent" /> elementraproinvestment@gmail.com
          </a>
          <a href="https://wa.me/19382806047" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 mt-2 text-sm text-foreground hover:text-accent transition-colors">
            <MessageCircle className="h-4 w-4 text-accent" /> +1 938 280 6047 (WhatsApp)
          </a>
          <p className="text-[11px] text-muted-foreground mt-4 leading-relaxed">
            Crypto investments carry risk. Past performance is not a guarantee of future returns.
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
