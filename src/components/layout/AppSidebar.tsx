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
  Gift
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { VortekLogo } from "./VortekLogo";

// Create context for sidebar state
export const SidebarContext = createContext<{ isOpen: boolean }>({ isOpen: false });

export function useSidebar() {
  return useContext(SidebarContext);
}

const userMenuItems = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Deposit", url: "/deposit", icon: ArrowDownCircle },
  { title: "Withdrawal", url: "/withdrawal", icon: Wallet },
  { title: "Investment Plans", url: "/investment-plans", icon: TrendingUp },
  { title: "Active Investments", url: "/active-investments", icon: TrendingUp },
  { title: "Transaction History", url: "/transactions", icon: History },
  { title: "Referrals", url: "/referrals", icon: Gift },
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
  const { isAdmin, signOut, profile } = useAuth();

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
                  VORTEK
                </h1>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Investment Inc</p>
              </div>
            </Link>
          </div>

          {/* New Company Notice */}
          <div className="mb-4 p-2 rounded-lg bg-primary/10 border border-primary/30">
            <p className="text-[10px] text-primary text-center font-medium">
              ⚡ Formerly ELEMENTRAPO - Rebranded to meet global standards
            </p>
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
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  isActive(item.url)
                    ? "bg-primary text-primary-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent"
                )}
              >
                <item.icon className="h-5 w-5" />
                {item.title}
              </Link>
            ))}

            {isAdmin && (
              <>
                <div className="my-4 border-t border-sidebar-border" />
                <p className="px-3 text-xs text-muted-foreground uppercase tracking-wider mb-2">System</p>
                {adminMenuItems.map((item) => (
                  <Link
                    key={item.title}
                    to={item.url}
                    onClick={() => setIsOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                      isActive(item.url)
                        ? "bg-destructive text-destructive-foreground"
                        : "text-sidebar-foreground hover:bg-sidebar-accent"
                    )}
                  >
                    <item.icon className="h-5 w-5" />
                    {item.title}
                  </Link>
                ))}
              </>
            )}
          </nav>

          {/* Sign Out */}
          <div className="mt-auto pt-4 border-t border-sidebar-border">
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