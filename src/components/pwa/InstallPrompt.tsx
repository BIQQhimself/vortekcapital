import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Download, Smartphone, Apple, Chrome, Share, MoreVertical, Plus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallPrompt() {
  const [showPrompt, setShowPrompt] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Check if already installed
    const standalone = window.matchMedia("(display-mode: standalone)").matches || 
      (window.navigator as any).standalone === true;
    setIsStandalone(standalone);

    // Detect platform
    const userAgent = navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent);
    const isAndroidDevice = /android/.test(userAgent);
    setIsIOS(isIOSDevice);
    setIsAndroid(isAndroidDevice);

    // Check if user dismissed recently
    const lastDismissed = localStorage.getItem("pwaInstallDismissed");
    if (lastDismissed) {
      const dismissedTime = new Date(lastDismissed).getTime();
      const now = new Date().getTime();
      const hoursSinceDismissed = (now - dismissedTime) / (1000 * 60 * 60);
      if (hoursSinceDismissed < 24) {
        setDismissed(true);
      }
    }

    // Listen for beforeinstallprompt
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!dismissed && !standalone) {
        setTimeout(() => setShowPrompt(true), 3000);
      }
    };

    window.addEventListener("beforeinstallprompt", handler);

    // Show iOS-only prompt after delay since iOS never fires beforeinstallprompt
    if (isIOSDevice && !standalone && !dismissed) {
      setTimeout(() => setShowPrompt(true), 5000);
    }

    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, [dismissed]);

  const handleInstall = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === "accepted") {
          setShowPrompt(false);
        }
      } catch {
        /* user dismissed */
      }
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    setDismissed(true);
    localStorage.setItem("pwaInstallDismissed", new Date().toISOString());
  };


  if (isStandalone || dismissed) return null;

  return (
    <Dialog open={showPrompt} onOpenChange={setShowPrompt}>
      <DialogContent className="bg-card border-border max-w-md mx-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <Download className="h-5 w-5 text-primary" />
            Install Vortek App
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Get the full experience with our mobile app
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Benefits */}
          <div className="grid grid-cols-2 gap-2">
            <div className="p-3 rounded-lg bg-secondary/50 text-center">
              <Smartphone className="h-6 w-6 mx-auto mb-1 text-primary" />
              <p className="text-xs text-muted-foreground">Works Offline</p>
            </div>
            <div className="p-3 rounded-lg bg-secondary/50 text-center">
              <Download className="h-6 w-6 mx-auto mb-1 text-primary" />
              <p className="text-xs text-muted-foreground">Faster Loading</p>
            </div>
          </div>

          {/* iOS Instructions */}
          {isIOS && (
            <Card className="border-primary/30 bg-primary/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Apple className="h-4 w-4" />
                  Install on iPhone/iPad
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">1</Badge>
                  <div className="flex items-center gap-2">
                    <span>Tap the</span>
                    <Share className="h-4 w-4 text-primary" />
                    <span>Share button</span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">2</Badge>
                  <span>Scroll down and tap "Add to Home Screen"</span>
                </div>
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">3</Badge>
                  <div className="flex items-center gap-2">
                    <span>Tap</span>
                    <Plus className="h-4 w-4 text-primary" />
                    <span>"Add"</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Android Instructions */}
          {isAndroid && !deferredPrompt && (
            <Card className="border-primary/30 bg-primary/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Chrome className="h-4 w-4" />
                  Install on Android
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">1</Badge>
                  <div className="flex items-center gap-2">
                    <span>Tap the</span>
                    <MoreVertical className="h-4 w-4 text-primary" />
                    <span>menu button</span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">2</Badge>
                  <span>Select "Install app" or "Add to Home screen"</span>
                </div>
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">3</Badge>
                  <span>Tap "Install" to confirm</span>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Direct Install Button (Chrome/Edge) */}
          {deferredPrompt && (
            <Button onClick={handleInstall} className="w-full gap-2" size="lg">
              <Download className="h-5 w-5" />
              Install Now
            </Button>
          )}

          <Button 
            variant="ghost" 
            onClick={handleDismiss}
            className="w-full text-muted-foreground"
          >
            <X className="h-4 w-4 mr-2" />
            Maybe Later
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Floating install button for users who dismissed the prompt
export function FloatingInstallButton() {
  const [showButton, setShowButton] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || 
      (window.navigator as any).standalone === true;
    setIsStandalone(standalone);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowButton(true);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setShowButton(false);
      }
      setDeferredPrompt(null);
    }
  };

  if (isStandalone || !showButton) return null;

  return (
    <Button
      onClick={handleInstall}
      className="fixed bottom-24 right-4 z-40 rounded-full shadow-lg gap-2 animate-bounce"
      size="sm"
    >
      <Download className="h-4 w-4" />
      Install
    </Button>
  );
}
