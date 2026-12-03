import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  CandlestickChart,
  CircleHelp,
  Ellipsis,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Receipt,
  Settings as SettingsIcon,
  ShieldCheck,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Brand, BrandMark } from "@/components/layout/Brand";
import { FullPageLoader } from "@/components/common/States";
import { Money, SimulatedTag } from "@/components/common/Primitives";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/PublicChrome";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";

const primaryNav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/binary-trading", label: "Binary trading", icon: CandlestickChart },
  { to: "/plans", label: "Plans", icon: Layers },
  { to: "/wallet", label: "Wallet", icon: Wallet },
  { to: "/positions", label: "My positions", icon: Layers },
  { to: "/transactions", label: "Activity", icon: Receipt },
];

const moneyNav = [
  { to: "/deposit", label: "Deposit", icon: ArrowDownToLine },
  { to: "/withdrawal", label: "Withdraw", icon: ArrowUpFromLine },
];

const supportNav = [
  { to: "/support", label: "Get help", icon: CircleHelp },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

const titles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/deposit": "Deposit",
  "/withdrawal": "Withdraw",
  "/plans": "Investment plans",
  "/wallet": "Wallet",
  "/positions": "My positions",
  "/binary-trading": "Binary trading",
  "/transactions": "Activity",
  "/support": "Get help",
  "/notifications": "Notifications",
  "/settings": "Settings",
  "/admin": "Super Admin",
};

const moreLinks = [
  { to: "/deposit", label: "Deposit", hint: "Testnet address", icon: ArrowDownToLine },
  { to: "/withdrawal", label: "Withdraw", hint: "USDT on TRON", icon: ArrowUpFromLine },
  { to: "/positions", label: "Positions", hint: "Plans and trades", icon: Layers },
  { to: "/transactions", label: "Activity", hint: "Full ledger", icon: Receipt },
  { to: "/support", label: "Get help", hint: "Support inbox", icon: CircleHelp },
  { to: "/notifications", label: "Notifications", hint: "In-app updates", icon: Bell },
  { to: "/settings", label: "Settings", hint: "PIN and security", icon: SettingsIcon },
];

function NavItem({ to, label, icon: Icon, onNavigate }: { to: string; label: string; icon: React.ComponentType<{ className?: string }>; onNavigate?: () => void }) {
  return (
    <NavLink
      to={to}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          "flex min-h-[40px] items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
          isActive ? "bg-primary/12 text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={cn("h-4 w-4", isActive ? "text-primary" : "text-muted-foreground")} aria-hidden />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );
}

function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  return online;
}

export default function AppShell() {
  const { user, session, loading, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const online = useOnline();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [dismissedNotice, setDismissedNotice] = useState(() => sessionStorage.getItem("vortek-notice") === "dismissed");

  useEffect(() => {
    setMobileOpen(false);
    setMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const title = titles[location.pathname] ?? (location.pathname.startsWith("/admin") ? "Super Admin" : "Vortek Capital");
    document.title = `${title} · Vortek Capital`;
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setMoreOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  if (loading) return <FullPageLoader label="Checking your session" />;
  if (!user) return <Navigate to={`/auth?next=${encodeURIComponent(location.pathname)}`} replace />;

  const unread = session?.notificationsUnread ?? 0;
  const adminUnread = session?.adminUnreadSupport ?? 0;
  const isAdmin = user.role === "admin";
  const moreActive = ["/deposit", "/withdrawal", "/positions", "/transactions", "/support", "/notifications", "/settings"].includes(location.pathname);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-4">
        <Brand to={isAdmin ? "/admin" : "/dashboard"} />
        <button className="rounded-md p-1 text-muted-foreground md:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mx-3 mb-3 rounded-lg border border-border bg-surface px-3 py-2.5">
        {isAdmin ? (
          <>
            <p className="muted-label">Admin console</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden /> Staging controls
            </p>
          </>
        ) : (
          <>
            <p className="muted-label">Available balance</p>
            <div className="mt-0.5 flex items-baseline justify-between">
              <Money value={user.availableUsd} className="text-lg font-semibold" />
              <SimulatedTag label="Test USD" />
            </div>
          </>
        )}
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-2 pb-4" aria-label="Main">
        <div className="space-y-0.5">
          {primaryNav.map((item) => (
            <NavItem key={item.to} {...item} onNavigate={() => setMobileOpen(false)} />
          ))}
        </div>
        <div>
          <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">Money</p>
          <div className="space-y-0.5">
            {moneyNav.map((item) => (
              <NavItem key={item.to} {...item} onNavigate={() => setMobileOpen(false)} />
            ))}
          </div>
        </div>
        <div>
          <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">Support</p>
          <div className="space-y-0.5">
            {supportNav.map((item) => (
              <NavItem key={item.to} {...item} onNavigate={() => setMobileOpen(false)} />
            ))}
          </div>
        </div>
        {isAdmin ? (
          <div>
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">Admin</p>
            <NavItem to="/admin" label={adminUnread ? `Super Admin · ${adminUnread} new` : "Super Admin"} icon={ShieldCheck} onNavigate={() => setMobileOpen(false)} />
          </div>
        ) : null}
      </nav>

      <div className="border-t border-border p-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">{initials(user.fullName)}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.fullName}</p>
            <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label="Sign out"
            onClick={async () => {
              await logout();
              navigate("/");
            }}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm">
        Skip to content
      </a>

      {!dismissedNotice ? (
        <div className="flex items-center justify-center gap-3 border-b border-warning/25 bg-warning/10 px-3 py-1.5 text-[11px] text-warning">
          <FlaskIcon />
          <p>Private testing environment. Balances and results are simulated; prices are labelled with their source.</p>
          <button
            className="rounded px-1 text-warning/80 hover:text-warning"
            onClick={() => {
              sessionStorage.setItem("vortek-notice", "dismissed");
              setDismissedNotice(true);
            }}
            aria-label="Dismiss testing notice"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {!online ? (
        <div className="flex items-center justify-center gap-2 border-b border-destructive/30 bg-destructive/10 px-3 py-1.5 text-[11px] text-destructive" role="status">
          <WifiOff className="h-3.5 w-3.5" aria-hidden />
          You are offline. Financial actions are paused and nothing will be cached.
        </div>
      ) : null}

      <div className="mx-auto flex max-w-[1500px]">
        <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 border-r border-border bg-surface/70 md:block">{sidebar}</aside>

        {mobileOpen ? (
          <div className="fixed inset-0 z-40 md:hidden">
            <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} aria-hidden />
            <aside className="absolute left-0 top-0 h-full w-[280px] border-r border-border bg-surface">{sidebar}</aside>
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/90 px-3 backdrop-blur sm:px-5">
            <button className="tap-target rounded-md text-muted-foreground md:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <div className="md:hidden">
              <BrandMark />
            </div>
            <h1 className="hidden truncate font-display text-sm font-semibold md:block">{titles[location.pathname] ?? (location.pathname.startsWith("/admin") ? "Super Admin" : "Vortek Capital")}</h1>
            <div className="ml-auto flex items-center gap-1">
              <ThemeToggle className="h-9 w-9 border-0" />
              <Link to="/notifications" className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted/60 hover:text-foreground" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
                <Bell className="h-4 w-4" />
                {unread ? <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-background" aria-hidden /> : null}
              </Link>
              <Link to="/settings" className="rounded-full" aria-label="Account settings">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">{initials(user.fullName)}</span>
              </Link>
            </div>
          </header>

          {user.passwordResetRequired ? (
            <div className="border-b border-warning/30 bg-warning/10 px-4 py-2 text-xs text-warning">
              A password reset was requested.{" "}
              <Link to="/settings" className="underline">Set a new password</Link>.
            </div>
          ) : null}
          {user.pinResetRequired ? (
            <div className="border-b border-primary/25 bg-primary/10 px-4 py-2 text-xs text-primary">
              Support started a withdrawal PIN reset.{" "}
              <Link to="/settings" className="underline">Choose a new PIN privately</Link>.
            </div>
          ) : null}

          <main id="main" className="min-w-0 flex-1 px-3 pb-28 pt-4 sm:px-5 sm:pb-10 sm:pt-6">
            <Outlet />
          </main>

          <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur md:hidden safe-bottom" aria-label="Primary mobile navigation">
            <div className="grid grid-cols-5">
              {[
                { to: "/dashboard", label: "Home", icon: LayoutDashboard },
                { to: "/binary-trading", label: "Trade", icon: CandlestickChart },
                { to: "/wallet", label: "Wallet", icon: Wallet },
                { to: "/plans", label: "Plans", icon: Layers },
              ].map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) => cn("flex min-h-[52px] flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium", isActive ? "text-primary" : "text-muted-foreground")}
                >
                  <Icon className="h-5 w-5" aria-hidden />
                  {label}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                aria-expanded={moreOpen}
                aria-controls="more-sheet"
                className={cn("flex min-h-[52px] flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium", moreActive ? "text-primary" : "text-muted-foreground")}
              >
                <Ellipsis className="h-5 w-5" aria-hidden />
                More
              </button>
            </div>
          </nav>
        </div>
      </div>

      {moreOpen ? (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="More navigation">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMoreOpen(false)} aria-hidden />
          <div id="more-sheet" className="absolute inset-x-0 bottom-0 bottom-sheet max-h-[85vh] overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" aria-hidden />
            <div className="flex items-center justify-between">
              <p className="font-display text-sm font-semibold">More</p>
              <button type="button" onClick={() => setMoreOpen(false)} className="tap-target rounded-md text-muted-foreground" aria-label="Close menu">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {moreLinks.map((link) => (
                <Link key={link.to} to={link.to} className="flex items-center gap-2.5 rounded-lg border border-border bg-surface px-3 py-2.5" onClick={() => setMoreOpen(false)}>
                  <link.icon className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-medium">{link.label}</span>
                    <span className="block truncate text-[10px] text-muted-foreground">{link.hint}</span>
                  </span>
                </Link>
              ))}
              {isAdmin ? (
                <Link to="/admin" className="flex items-center gap-2.5 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2.5" onClick={() => setMoreOpen(false)}>
                  <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-medium">Super Admin</span>
                    <span className="block truncate text-[10px] text-muted-foreground">Queues and settings</span>
                  </span>
                </Link>
              ) : null}
            </div>
            <div className="mt-4 flex items-center justify-between rounded-lg border border-border px-3 py-2">
              <span className="text-xs text-muted-foreground">Appearance</span>
              <ThemeToggle className="h-9 w-9" />
            </div>
            <Button
              variant="outline"
              className="mt-3 w-full"
              onClick={async () => {
                await logout();
                navigate("/");
              }}
            >
              <LogOut className="mr-2 h-4 w-4" aria-hidden /> Sign out
            </Button>
            <p className="mt-3 text-center text-[10px] text-muted-foreground">Simulated staging build · no real funds</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FlaskIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <path d="M9 3h6M10 3v5.2L5.5 17a3 3 0 0 0 2.7 4.3h7.6a3 3 0 0 0 2.7-4.3L14 8.2V3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
