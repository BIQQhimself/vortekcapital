import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { lazy, Suspense } from "react";
import { WagmiProvider } from 'wagmi';
import { wagmiConfig } from '@/config/web3';
import { AuthProvider } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";
import { AuroraBackdrop } from "@/components/fx/AuroraBackdrop";
import { GrainOverlay } from "@/components/fx/GrainOverlay";
import { RouteTransition } from "@/components/fx/RouteTransition";

// Eager load critical pages
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";

// Lazy load non-critical pages for faster initial load
const Deposit = lazy(() => import("./pages/Deposit"));
const Withdrawal = lazy(() => import("./pages/Withdrawal"));
const Transactions = lazy(() => import("./pages/Transactions"));
const InvestmentPlans = lazy(() => import("./pages/InvestmentPlans"));
const ActiveInvestments = lazy(() => import("./pages/ActiveInvestments"));
const BinaryTrading = lazy(() => import("./pages/BinaryTrading"));
const Admin = lazy(() => import("./pages/Admin"));
const AdminChatPage = lazy(() => import("./pages/AdminChat"));
const Settings = lazy(() => import("./pages/Settings"));
const Referrals = lazy(() => import("./pages/Referrals"));
const ChatPage = lazy(() => import("./pages/Chat"));
const AIChatPage = lazy(() => import("./pages/AIChat"));
const NotificationsPage = lazy(() => import("./pages/Notifications"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30, // 30 minutes (formerly cacheTime)
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Loading fallback component
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <Loader2 className="h-8 w-8 animate-spin text-primary" />
  </div>
);

const App = () => (
  <WagmiProvider config={wagmiConfig}>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <AuroraBackdrop />
        <GrainOverlay />
        <BrowserRouter>
          <RouteTransition />
          <AuthProvider>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/deposit" element={<Deposit />} />
                <Route path="/withdrawal" element={<Withdrawal />} />
                <Route path="/transactions" element={<Transactions />} />
                <Route path="/investment-plans" element={<InvestmentPlans />} />
                <Route path="/active-investments" element={<ActiveInvestments />} />
                <Route path="/binary-trading" element={<BinaryTrading />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/referrals" element={<Referrals />} />
                <Route path="/chat" element={<ChatPage />} />
                <Route path="/ai-chat" element={<AIChatPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/admin/chat" element={<AdminChatPage />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </WagmiProvider>
);

export default App;
