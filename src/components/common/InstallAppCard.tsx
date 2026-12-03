import { useEffect, useState } from "react";
import { CheckCircle2, Download, RefreshCw, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function InstallAppCard() {
  const [promptEvent, setPromptEvent] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    setInstalled(standalone);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPrompt);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Smartphone className="h-4 w-4 text-primary" aria-hidden /> Install on your phone
        </h2>
        {installed ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-success">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Installed
          </span>
        ) : null}
      </div>
      <div className="panel-body space-y-3 text-sm text-muted-foreground">
        <p>
          Vortek uses a static manifest, so it can be added to your home screen where the browser supports installation. There is no offline app-shell
          cache: a reload always fetches the latest deployment, and financial actions never work offline.
        </p>
        <ul className="space-y-1.5 text-xs">
          <li><span className="font-medium text-foreground">iPhone or iPad:</span> open in Safari, tap Share, then Add to Home Screen.</li>
          <li><span className="font-medium text-foreground">Android:</span> open the browser menu and choose Install app or Add to Home screen.</li>
          <li><span className="font-medium text-foreground">Desktop:</span> use the install icon in the address bar, or the browser menu.</li>
        </ul>
        <div className="flex flex-wrap gap-2">
          {promptEvent ? (
            <Button
              size="sm"
              onClick={async () => {
                await promptEvent.prompt();
                await promptEvent.userChoice;
                setPromptEvent(null);
              }}
            >
              <Download className="mr-1.5 h-4 w-4" aria-hidden /> Install app
            </Button>
          ) : null}
          <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
            <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden /> Reload latest version
          </Button>
        </div>
      </div>
    </section>
  );
}
