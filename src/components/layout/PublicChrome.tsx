import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, Menu, Moon, Sun, X } from "lucide-react";
import { Brand } from "@/components/layout/Brand";
import { Button } from "@/components/ui/button";
import { getStoredTheme, applyTheme, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const links = [
  { href: "/#platform", label: "Platform" },
  { href: "/#markets", label: "Markets" },
  { href: "/#plans", label: "Plans" },
  { href: "/#security", label: "Security" },
  { href: "/#faq", label: "FAQ" },
];

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>(() => getStoredTheme());
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => {
        applyTheme(next);
        setTheme(next);
      }}
      className={cn("tap-target inline-flex items-center justify-center rounded-lg border border-border/70 text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground", className)}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
    >
      {theme === "dark" ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
    </button>
  );
}

export function PublicNav() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Brand />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle className="h-9 w-9 border-0" />
          <Link to="/auth" className="hidden text-sm text-muted-foreground transition-colors hover:text-foreground sm:block">
            Sign in
          </Link>
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link to="/auth">
              Enter staging <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden />
            </Link>
          </Button>
          <button
            type="button"
            className="tap-target inline-flex items-center justify-center rounded-lg border border-border text-muted-foreground lg:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="public-menu"
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </button>
        </div>
      </div>
      {open ? (
        <div id="public-menu" className="border-t border-border bg-card px-4 pb-4 pt-2 lg:hidden">
          <nav className="grid gap-0.5" aria-label="Mobile">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="tap-target flex items-center rounded-lg px-2 text-sm text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
            <Link
              to="/auth"
              onClick={() => setOpen(false)}
              className="tap-target mt-2 flex items-center justify-center rounded-lg bg-primary text-sm font-medium text-primary-foreground"
            >
              Enter staging
            </Link>
          </nav>
        </div>
      ) : null}
      {location.pathname !== "/" ? null : null}
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-surface/60">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Brand />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Intelligence. Precision. Performance. An invite-only simulation workspace for testing exchange-style flows without real funds.
            </p>
            <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground/80">
              Vortek Capital is a staging product. Not a live exchange, broker, investment adviser, or custodian. No mainnet funds, payouts or live
              order routing.
            </p>
          </div>
          <FooterColumn
            title="Platform"
            items={[
              { to: "/auth", label: "Sign in" },
              { to: "/auth", label: "Create account" },
              { to: "/#plans", label: "Investment plans" },
              { to: "/#markets", label: "Market data" },
            ]}
          />
          <FooterColumn
            title="Support"
            items={[
              { to: "/support", label: "Get help" },
              { to: "/#faq", label: "FAQ" },
              { to: "/#simulation", label: "What is simulated" },
            ]}
          />
          <FooterColumn
            title="Legal"
            items={[
              { to: "/privacy", label: "Privacy" },
              { to: "/terms", label: "Terms" },
              { to: "/risk", label: "Risk disclosure" },
            ]}
          />
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-border/70 pt-6 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Vortek Capital. Simulated staging build.</p>
          <p>Test credits only · Testnet deposits · No real payouts</p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, items }: { title: string; items: { to: string; label: string }[] }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{title}</p>
      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li key={`${item.to}-${item.label}`}>
            <Link to={item.to} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
