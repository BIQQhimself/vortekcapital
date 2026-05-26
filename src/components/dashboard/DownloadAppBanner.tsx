import { Download, Smartphone, Sparkles, Apple, Chrome, Share, MoreVertical, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// Module-level cache so any component (banner, floating button, dialog)
// can reuse the SAME `beforeinstallprompt` event — the browser only fires
// it once per page load.
let cachedPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(p: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    cachedPrompt = e as BeforeInstallPromptEvent;
    promptListeners.forEach((cb) => cb(cachedPrompt));
  });
  window.addEventListener("appinstalled", () => {
    cachedPrompt = null;
    promptListeners.forEach((cb) => cb(null));
  });
}

function useInstallPrompt() {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(cachedPrompt);
  useEffect(() => {
    const cb = (p: BeforeInstallPromptEvent | null) => setPrompt(p);
    promptListeners.add(cb);
    return () => {
      promptListeners.delete(cb);
    };
  }, []);
  return prompt;
}

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as any).standalone === true
  );
}

function detectPlatform() {
  if (typeof navigator === "undefined") return { ios: false, android: false };
  const ua = navigator.userAgent.toLowerCase();
  return {
    ios: /iphone|ipad|ipod/.test(ua),
    android: /android/.test(ua),
  };
}

export function DownloadAppBanner() {
  const prompt = useInstallPrompt();
  const [installed, setInstalled] = useState(false);
  const [open, setOpen] = useState(false);
  const { ios, android } = detectPlatform();

  useEffect(() => {
    setInstalled(isStandalone());
    const onInstalled = () => setInstalled(true);
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);

  const triggerInstall = async () => {
    if (prompt) {
      try {
        await prompt.prompt();
        const { outcome } = await prompt.userChoice;
        if (outcome === "accepted") {
          cachedPrompt = null;
          promptListeners.forEach((cb) => cb(null));
          setInstalled(true);
        }
      } catch {
        setOpen(true);
      }
    } else {
      // No native prompt available (iOS Safari, or already shown) — open instructions
      setOpen(true);
    }
  };

  if (installed) return null;

  return (
    <>
      <button
        onClick={triggerInstall}
        type="button"
        className="w-full text-left group relative overflow-hidden rounded-2xl border border-accent/30 bg-gradient-prestige px-4 py-4 md:px-6 md:py-5 shadow-gold hover:-translate-y-0.5 transition-transform"
        aria-label="Install the Vortek app"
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="prestige-card max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display">
              <Download className="h-5 w-5 text-accent" />
              Install Vortek App
            </DialogTitle>
            <DialogDescription>
              Add Vortek to your home screen for the full app experience.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <Card className="border-accent/30 bg-accent/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Apple className="h-4 w-4" /> Install on iPhone or iPad
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">1</Badge>
                  <span className="flex items-center gap-2">
                    Tap the <Share className="h-4 w-4 text-accent" /> Share button in Safari
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">2</Badge>
                  <span>Scroll and tap "Add to Home Screen"</span>
                </div>
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">3</Badge>
                  <span className="flex items-center gap-2">
                    Confirm with <Plus className="h-4 w-4 text-accent" /> Add
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="border-accent/30 bg-accent/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Chrome className="h-4 w-4" /> Install on Android or Desktop
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">1</Badge>
                  <span className="flex items-center gap-2">
                    Open the browser <MoreVertical className="h-4 w-4 text-accent" /> menu
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">2</Badge>
                  <span>Select "Install app" or "Add to Home screen"</span>
                </div>
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">3</Badge>
                  <span>Confirm "Install"</span>
                </div>
              </CardContent>
            </Card>

            {prompt && (ios || android) === false && (
              <Button
                onClick={triggerInstall}
                className="w-full gap-2 bg-gradient-gold text-accent-foreground"
                size="lg"
              >
                <Download className="h-5 w-5" /> Install now
              </Button>
            )}

            <Button variant="ghost" onClick={() => setOpen(false)} className="w-full">
              <X className="h-4 w-4 mr-2" /> Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
