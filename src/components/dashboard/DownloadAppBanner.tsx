import { Download, Smartphone, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function DownloadAppBanner() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt as any);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt as any);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleClick = async () => {
    if (deferred) {
      await deferred.prompt();
      await deferred.userChoice;
      setDeferred(null);
    } else {
      // iOS / fallback instructions
      alert(
        "Install the Vortek app:\n\n• iOS Safari: tap Share → 'Add to Home Screen'.\n• Android Chrome: tap menu → 'Install app'.\n• Desktop: tap the install icon in the address bar."
      );
    }
  };

  if (installed) return null;

  return (
    <button
      onClick={handleClick}
      className="w-full text-left group relative overflow-hidden rounded-2xl border border-accent/30 bg-gradient-prestige px-4 py-4 md:px-6 md:py-5 shadow-gold hover:-translate-y-0.5 transition-transform"
      aria-label="Download the Vortek app"
    >
      <div className="absolute inset-0 bg-gradient-radial-gold opacity-60 pointer-events-none" />
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
        style={{
          background:
            "linear-gradient(105deg, transparent 30%, hsl(var(--accent) / 0.25) 50%, transparent 70%)",
          animation: "shimmer 2.4s linear infinite",
        }}
      />
      <div className="relative flex items-center gap-4">
        <div className="shrink-0 h-12 w-12 md:h-14 md:w-14 rounded-xl bg-background/40 backdrop-blur flex items-center justify-center ring-1 ring-accent/40">
          <Smartphone className="h-6 w-6 md:h-7 md:w-7 text-accent" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-widest text-accent-soft flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" /> Vortek mobile · Trade anywhere
          </p>
          <p className="font-display font-bold text-base md:text-lg text-foreground mt-0.5 leading-tight">
            Get the Vortek app — faster trades, instant alerts, biometric login
          </p>
          <p className="text-xs text-accent-soft/80 mt-0.5 hidden sm:block">
            Install in seconds. No app store required.
          </p>
        </div>
        <Button
          size="sm"
          className="bg-gradient-gold text-accent-foreground hover:opacity-95 shadow-gold gap-2 hidden sm:inline-flex"
        >
          <Download className="h-4 w-4" />
          Install now
        </Button>
        <Button size="icon" className="bg-gradient-gold text-accent-foreground sm:hidden">
          <Download className="h-4 w-4" />
        </Button>
      </div>
      <style>{`@keyframes shimmer { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }`}</style>
    </button>
  );
}
