import { ReactNode, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AppSidebar } from "./AppSidebar";
import { ScrollingBanner } from "./ScrollingBanner";
import { GlobalNotifications } from "./GlobalNotifications";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { useAuth } from "@/contexts/AuthContext";
import { PasswordResetDialog } from "@/components/auth/PasswordResetDialog";
import { UserChat } from "@/components/chat/UserChat";
import { AIChatbot } from "@/components/chat/AIChatbot";
import { useAutoLanguage } from "@/hooks/useAutoLanguage";
import { useVisitorTracking } from "@/hooks/useVisitorTracking";
import { InstallPrompt, FloatingInstallButton } from "@/components/pwa/InstallPrompt";

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { user, isLoading, profile, isAdmin, isModerator } = useAuth();
  const navigate = useNavigate();
  
  // Auto-detect and set language based on user's location
  useAutoLanguage();
  
  // Track visitor and send admin notification
  useVisitorTracking();

  useEffect(() => {
    if (!isLoading && !user) {
      navigate('/auth');
    }
  }, [user, isLoading, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />
      
      {/* Scrolling Banner */}
      <ScrollingBanner />

      {/* Top-right Notification Bell */}
      <div className="fixed top-3 right-4 z-40 flex items-center gap-2">
        <NotificationBell />
      </div>
      
      {/* Main Content */}
      <main className="lg:pl-64 pt-16">
        <div className="p-4 md:p-6 lg:p-8">
          {children}
        </div>
      </main>

      {/* Global Notifications - Fake Transactions & Customer Support */}
      <GlobalNotifications />

      {/* User Chat Button */}
      {/* User Chat Button — hidden for admins/moderators (they use the admin support inbox) */}
      {!isAdmin && !isModerator && <UserChat />}

      {/* AI Chatbot */}
      <AIChatbot />

      {/* Password Reset Dialog */}
      {profile?.password_reset_required && <PasswordResetDialog />}

      {/* PWA Install Prompt */}
      <InstallPrompt />
      <FloatingInstallButton />
    </div>
  );
}