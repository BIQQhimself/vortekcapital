import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  CandlestickChart,
  CircleHelp,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Receipt,
  Settings as SettingsIcon,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Brand, BrandMark } from "@/components/layout/Brand";
import { FullPageLoader } from "@/components/common/States";
import { Money, SimulatedTag } from "@/components/common/Primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";

const primaryNav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/binary-trading", label: "Binary trading", icon: CandlestickChart },
  { to: "/plans", label: "Plans", icon: Layers },
  { to: "/positions", label: "My positions", icon: Wallet },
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
  "/positions": "My positions",
  "/binary-trading": "Binary trading",
  "/transactions": "Activity",
  "/support": "Get help",
  "/notifications": "Notifications",
  "/settings": "Settings",
  "/admin": "Super Admin",
};

function NavItem({ to, label, icon: Icon, onNavigate }: { to: string; label: string; icon: React.ComponentType<{ className?: string }>; onNavigate?: () => void }) {
  return (
    <NavLink
      to={to}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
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

export default function AppShell() {
  const { user, session, loading, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dismissedNotice, setDismissedNotice] = useState(() => sessionStorage.getItem("vortek-notice") === "dismissed");

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const title = titles[location.pathname] ?? (location.pathname.startsWith("/admin") ? "Super Admin" : "Vortek Capital");
    document.title = `${title} · Vortek Capital`;
  }, [location.pathname]);

  if (loading) return <FullPageLoader label="Checking your session" />;
  if (!user) return <Navigate to={`/auth?next=${encodeURIComponent(location.pathname)}`} replace />;

  const unread = session?.notificationsUnread ?? 0;
  const adminUnread = session?.adminUnreadSupport ?? 0;
  const isAdmin = user.role === "admin";

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-4">
        <Brand to={isAdmin ? "/admin" : "/dashboard"} />
        <button className="rounded-md p-1 text-muted-foreground md:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mx-3 mb-3 rounded-lg border border-border bg-surface px-3 py-2.5">
        <p className="muted-label">Available balance</p>
        <div className="mt-0.5 flex items-baseline justify-between">
          <Money value={user.availableUsd} className="text-lg font-semibold" />
          <SimulatedTag label="Test USD" />
        </div>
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
          <p>
            Private testing environment. Balances, prices marked simulated, and results are not real money.
          </p>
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
            <button className="rounded-md p-1.5 text-muted-foreground md:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <div className="md:hidden">
              <BrandMark />
            </div>
            <h1 className="hidden truncate text-sm font-semibold md:block">{titles[location.pathname] ?? (location.pathname.startsWith("/admin") ? "Super Admin" : "Vortek Capital")}</h1>
            <div className="ml-auto flex items-center gap-1.5">
              <Link to="/notifications" className="relative rounded-lg p-2 text-muted-foreground hover:bg-muted/60 hover:text-foreground" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
                <Bell className="h-4.5 w-4.5 h-5 w-5" />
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
              <Link to="/settings" className="underline">
                Set a new password
              </Link>
              .
            </div>
          ) : null}
          {user.pinResetRequired ? (
            <div className="border-b border-primary/25 bg-primary/10 px-4 py-2 text-xs text-primary">
              Support started a withdrawal PIN reset.{" "}
              <Link to="/settings" className="underline">
                Choose a new PIN privately
              </Link>
              .
            </div>
          ) : null}

          <main id="main" className="min-w-0 flex-1 px-3 pb-28 pt-4 sm:px-5 sm:pb-10 sm:pt-6">
            <Outlet />
          </main>

          <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur md:hidden safe-bottom" aria-label="Quick navigation">
            <div className="grid grid-cols-5">
              {[
                { to: "/dashboard", label: "Home", icon: LayoutDashboard },
                { to: "/binary-trading", label: "Trade", icon: CandlestickChart },
                { to: "/plans", label: "Plans", icon: Layers },
                { to: "/deposit", label: "Fund", icon: ArrowDownToLine },
                { to: "/support", label: "Help", icon: CircleHelp },
              ].map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) => cn("flex flex-col items-center gap-1 py-2 text-[10px] font-medium", isActive ? "text-primary" : "text-muted-foreground")}
                >
                  <Icon className="h-5 w-5" aria-hidden />
                  {label}
                </NavLink>
              ))}
            </div>
          </nav>
        </div>
      </div>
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
