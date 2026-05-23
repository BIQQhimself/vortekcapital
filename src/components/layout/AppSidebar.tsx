import { useState, useEffect, createContext, useContext } from "react";
import { Link, useLocation } from "react-router-dom";
import { 
  Menu, 
  X, 
  Home, 
  Wallet, 
  TrendingUp, 
  History, 
  ArrowDownCircle, 
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
  Shield,
  Gift,
  Eye,
  CandlestickChart,
  Bot
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { VortekLogo } from "./VortekLogo";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

// Create context for sidebar state
export const SidebarContext = createContext<{ isOpen: boolean }>({ isOpen: false });

export function useSidebar() {
  return useContext(SidebarContext);
}

const userMenuItems = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Binary Trading", url: "/binary-trading", icon: CandlestickChart },
  { title: "Deposit", url: "/deposit", icon: ArrowDownCircle },
  { title: "Withdrawal", url: "/withdrawal", icon: Wallet },
  { title: "Investment Plans", url: "/investment-plans", icon: TrendingUp },
  { title: "Active Investments", url: "/active-investments", icon: TrendingUp },
  { title: "Transaction History", url: "/transactions", icon: History },
  { title: "Referrals", url: "/referrals", icon: Gift },
  { title: "AI Assistant", url: "/ai-chat", icon: Bot },
  { title: "Settings", url: "/settings", icon: Settings },
];

const adminMenuItems = [
  { title: "System Panel", url: "/admin", icon: Shield },
];

// Export the sidebar open state setter for use in other components
let setSidebarOpenGlobal: ((open: boolean) => void) | null = null;

export function getSidebarState() {
  return setSidebarOpenGlobal;
}

export function AppSidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const { isAdmin, isModerator, signOut, profile } = useAuth();
  
  // Check if user has any elevated access
  const hasElevatedAccess = isAdmin || isModerator;

  // Set global reference
  useEffect(() => {
    setSidebarOpenGlobal = setIsOpen;
    return () => {
      setSidebarOpenGlobal = null;
    };
  }, []);

  // Broadcast sidebar state changes
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('sidebarStateChange', { detail: { isOpen } }));
  }, [isOpen]);

  const isActive = (path: string) => location.pathname === path;

  const handleSignOut = async () => {
    await signOut();
    setIsOpen(false);
  };

  return (
    <SidebarContext.Provider value={{ isOpen }}>
      {/* Mobile Menu Button */}
      <Button
        variant="ghost"
        size="icon"
        className="fixed top-4 left-4 z-50 lg:hidden"
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
      </Button>

      {/* Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "fixed top-0 left-0 h-full w-64 bg-sidebar border-r border-sidebar-border z-50 transform transition-transform duration-300 ease-in-out",
        isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}>
        <div className="flex flex-col h-full p-4 overflow-y-auto scrollbar-thin scrollbar-thumb-sidebar-accent scrollbar-track-transparent">
          {/* Logo */}
          <div className="mb-8 pt-4">
            <Link to="/" className="flex items-center gap-3" onClick={() => setIsOpen(false)}>
              <VortekLogo size="default" />
              <div>
                <h1 className="font-display font-black text-xl text-foreground leading-tight tracking-tight">
                  <span className="text-primary">VOR</span><span className="text-accent">TEK</span>
                </h1>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Trading Platform</p>
              </div>
            </Link>
          </div>

          {/* User Info */}
          {profile && (
            <div className="mb-6 p-3 rounded-lg bg-sidebar-accent">
              <p className="text-sm text-muted-foreground">Welcome back,</p>
              <p className="font-medium text-foreground truncate">{profile.full_name || profile.email}</p>
            </div>
          )}

          {/* Navigation */}
          <nav className="flex-1 space-y-1">
            {userMenuItems.map((item) => (
              <Link
                key={item.title}
                to={item.url}
                onClick={() => setIsOpen(false)}
                className={cn(
                  "group relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                  isActive(item.url)
                    ? "bg-gradient-emerald text-accent-soft border border-accent/30 shadow-[0_0_24px_-12px_hsl(var(--accent)/0.4)]"
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground"
                )}
              >
                {isActive(item.url) && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-accent" />
                )}
                <item.icon className="h-5 w-5" />
                {item.title}
              </Link>
            ))}

            {hasElevatedAccess && (
              <>
                <div className="my-4 border-t border-sidebar-border" />
                <div className="px-3 mb-2 flex items-center gap-2">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">System</p>
                  {isModerator && !isAdmin && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      <Eye className="h-2.5 w-2.5 mr-0.5" />
                      View Only
                    </Badge>
                  )}
                </div>
                {adminMenuItems.map((item) => (
                  <Link
                    key={item.title}
                    to={item.url}
                    onClick={() => setIsOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                      isActive(item.url)
                        ? isModerator && !isAdmin 
                          ? "bg-secondary text-secondary-foreground"
                          : "bg-destructive text-destructive-foreground"
                        : "text-sidebar-foreground hover:bg-sidebar-accent"
                    )}
                  >
                    <item.icon className="h-5 w-5" />
                    {item.title}
                    {isModerator && !isAdmin && (
                      <Badge variant="outline" className="ml-auto text-[8px] px-1">MOD</Badge>
                    )}
                  </Link>
                ))}
              </>
            )}
          </nav>

          {/* Theme Toggle & Sign Out */}
          <div className="mt-auto pt-4 border-t border-sidebar-border space-y-2">
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-sm text-muted-foreground">Theme</span>
              <ThemeToggle />
            </div>
            <Button
              variant="ghost"
              className="w-full justify-start text-muted-foreground hover:text-foreground"
              onClick={handleSignOut}
            >
              <LogOut className="h-5 w-5 mr-3" />
              Sign Out
            </Button>
          </div>
        </div>
      </aside>
    </SidebarContext.Provider>
  );
}