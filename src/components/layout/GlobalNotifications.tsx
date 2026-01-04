import { useState, useEffect } from "react";
import { FakeTransactionNotifications } from "@/components/dashboard/FakeTransactionNotifications";
import { ContactSupportButton } from "@/components/layout/ContactSupportButton";

export function GlobalNotifications() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const handleSidebarChange = (e: CustomEvent<{ isOpen: boolean }>) => {
      setSidebarOpen(e.detail.isOpen);
    };

    window.addEventListener('sidebarStateChange', handleSidebarChange as EventListener);
    return () => {
      window.removeEventListener('sidebarStateChange', handleSidebarChange as EventListener);
    };
  }, []);

  return (
    <>
      <FakeTransactionNotifications hidden={sidebarOpen} />
      <ContactSupportButton hidden={sidebarOpen} />
    </>
  );
}