import { useState, useEffect } from "react";
import { FakeTransactionNotifications } from "@/components/dashboard/FakeTransactionNotifications";
import { useAuth } from "@/contexts/AuthContext";

export function GlobalNotifications() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { isAdmin } = useAuth();

  useEffect(() => {
    const handleSidebarChange = (e: CustomEvent<{ isOpen: boolean }>) => {
      setSidebarOpen(e.detail.isOpen);
    };

    window.addEventListener('sidebarStateChange', handleSidebarChange as EventListener);
    return () => {
      window.removeEventListener('sidebarStateChange', handleSidebarChange as EventListener);
    };
  }, []);

  // Don't show fake transactions to admin
  if (isAdmin) return null;

  return (
    <FakeTransactionNotifications hidden={sidebarOpen} />
  );
}