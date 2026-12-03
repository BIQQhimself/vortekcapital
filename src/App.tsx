import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Suspense, lazy } from "react";
import { AuthProvider } from "@/context/AuthContext";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { FullPageLoader } from "@/components/common/States";
import Landing from "@/pages/Landing";
import Auth from "@/pages/Auth";
import Dashboard from "@/pages/Dashboard";
import AppShell from "@/components/layout/AppShell";

const Deposit = lazy(() => import("@/pages/Deposit"));
const Withdrawal = lazy(() => import("@/pages/Withdrawal"));
const Plans = lazy(() => import("@/pages/Plans"));
const Positions = lazy(() => import("@/pages/Positions"));
const BinaryTrading = lazy(() => import("@/pages/BinaryTrading"));
const Transactions = lazy(() => import("@/pages/Transactions"));
const Support = lazy(() => import("@/pages/Support"));
const Notifications = lazy(() => import("@/pages/Notifications"));
const Settings = lazy(() => import("@/pages/Settings"));
const Admin = lazy(() => import("@/pages/Admin"));
const Legal = lazy(() => import("@/pages/Legal"));
const Wallet = lazy(() => import("@/pages/Wallet"));
const NotFound = lazy(() => import("@/pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      refetchOnWindowFocus: true,
      retry: 1,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <Toaster position="top-center" theme="dark" richColors />
        <BrowserRouter>
          <AuthProvider>
            <Suspense fallback={<FullPageLoader label="Loading workspace" />}>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/privacy" element={<Legal />} />
                <Route path="/terms" element={<Legal />} />
                <Route path="/risk" element={<Legal />} />
                <Route element={<AppShell />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/deposit" element={<Deposit />} />
                  <Route path="/withdrawal" element={<Withdrawal />} />
                  <Route path="/plans" element={<Plans />} />
                  <Route path="/wallet" element={<Wallet />} />
                  <Route path="/positions" element={<Positions />} />
                  <Route path="/binary-trading" element={<BinaryTrading />} />
                  <Route path="/transactions" element={<Transactions />} />
                  <Route path="/support" element={<Support />} />
                  <Route path="/notifications" element={<Notifications />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/admin" element={<Admin />} />
                  <Route path="/admin/:section" element={<Admin />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
