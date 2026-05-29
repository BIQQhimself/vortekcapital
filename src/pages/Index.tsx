import { useState, useCallback, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { IntroSplash } from "@/components/layout/IntroSplash";
import vortekLogo from "@/assets/vortek-logo.jpeg";
import { LiveTickerStrip } from "@/components/home/LiveTickerStrip";
import { FeaturedHero } from "@/components/home/FeaturedHero";
import { MarketsGrid } from "@/components/home/MarketsGrid";
import { WhyVortek } from "@/components/home/WhyVortek";
import { HowItWorks } from "@/components/home/HowItWorks";
import { PayoutStream } from "@/components/home/PayoutStream";
import { FaqSection } from "@/components/home/FaqSection";
import { SiteFooter } from "@/components/home/SiteFooter";
import { PortfolioPreview } from "@/components/home/PortfolioPreview";
import { TradingTerminalMock } from "@/components/home/TradingTerminalMock";
import { SecurityBadges } from "@/components/home/SecurityBadges";
import { SmoothScrollProvider } from "@/components/motion/SmoothScrollProvider";
import { Reveal } from "@/components/motion/Reveal";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { ArrowRight, ShieldCheck } from "lucide-react";

export default function Index() {
  const { user } = useAuth();
  const [showSplash, setShowSplash] = useState(() => !sessionStorage.getItem("vortek-intro-seen"));
  const [scrolled, setScrolled] = useState(false);

  const handleSplashComplete = useCallback(() => {
    sessionStorage.setItem("vortek-intro-seen", "1");
    setShowSplash(false);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const ctaHref = user ? "/dashboard" : "/auth";

  return (
    <>
      {showSplash && <IntroSplash onComplete={handleSplashComplete} />}
      <SmoothScrollProvider />

      <div className="min-h-screen bg-background relative">
        {/* Atmospheric backdrop */}
        <div className="pointer-events-none fixed inset-0 -z-10 opacity-60">
          <div className="absolute -top-32 -left-32 w-[60vw] h-[60vw] rounded-full bg-primary/15 blur-[140px]" />
          <div className="absolute -bottom-40 -right-32 w-[50vw] h-[50vw] rounded-full bg-accent/15 blur-[160px]" />
          <div
            className="absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage:
                "linear-gradient(hsl(var(--accent)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--accent)) 1px, transparent 1px)",
              backgroundSize: "60px 60px",
            }}
          />
        </div>

        {/* Nav */}
        <header
          className={`sticky top-0 z-40 border-b border-border/60 backdrop-blur-xl transition-all duration-300 ${
            scrolled ? "bg-background/85 shadow-[0_1px_0_0_hsl(44_60%_56%/0.15)]" : "bg-background/60"
          }`}
        >
          <div className={`container-prestige flex items-center justify-between transition-all ${scrolled ? "h-14" : "h-16"}`}>
            <Link to="/" className="flex items-center gap-3">
              <img src={vortekLogo} alt="Vortek Capital logo" className="w-10 h-10 rounded-xl object-cover shadow-gold" />
              <div className="leading-tight">
                <p className="font-display font-bold text-lg tracking-tight">
                  <span className="text-primary-glow">VOR</span>
                  <span className="text-accent">TEK</span>
                </p>
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Capital · Trading desk</p>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-8 text-sm">
              <a href="#markets" className="text-foreground/80 hover:text-accent transition-colors">Markets</a>
              <a href="#portfolio" className="text-foreground/80 hover:text-accent transition-colors">Portfolio</a>
              <a href="#terminal" className="text-foreground/80 hover:text-accent transition-colors">Terminal</a>
              <a href="#how" className="text-foreground/80 hover:text-accent transition-colors">How it works</a>
              <a href="#faq" className="text-foreground/80 hover:text-accent transition-colors">FAQ</a>
            </nav>

            <div className="flex gap-2 items-center">
              {!user && (
                <Link to="/auth" className="hidden sm:inline-flex">
                  <Button variant="ghost" size="sm">Log in</Button>
                </Link>
              )}
              <Link to={ctaHref}>
                <MagneticButton>
                  <Button size="sm" className="bg-gradient-gold text-accent-foreground hover:opacity-95 shadow-gold">
                    {user ? "Dashboard" : "Open account"}
                    <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                </MagneticButton>
              </Link>
            </div>
          </div>
          <LiveTickerStrip />
        </header>

        <main>
          <FeaturedHero ctaHref={ctaHref} />

          {/* Trust strip */}
          <Reveal as="section" className="container-prestige -mt-2 mb-2">
            <div className="prestige-card px-6 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4 text-accent" />
                Trusted by institutional desks and self-directed investors in 60+ countries
              </div>
              <div className="flex items-center gap-6 text-[11px] uppercase tracking-widest text-muted-foreground/80">
                <span>BSC · BEP20</span>
                <span className="hidden sm:inline">Finnhub live feeds</span>
                <span className="hidden md:inline">On-chain reserves</span>
                <span className="hidden lg:inline">24/7 desk</span>
              </div>
            </div>
          </Reveal>

          <div id="markets"><MarketsGrid /></div>
          <div id="portfolio"><PortfolioPreview /></div>
          <div id="terminal"><TradingTerminalMock /></div>
          <WhyVortek />
          <div id="how"><HowItWorks /></div>
          <SecurityBadges />
          <PayoutStream />
          <div id="faq"><FaqSection /></div>

          {/* Final CTA */}
          <Reveal as="section" className="container-prestige pb-20">
            <div className="prestige-card relative overflow-hidden p-10 sm:p-14 text-center">
              <div className="absolute inset-0 bg-gradient-prestige opacity-20 pointer-events-none" />
              <h2 className="font-display font-bold text-3xl sm:text-4xl text-foreground relative">
                Ready to make your capital work harder?
              </h2>
              <p className="text-muted-foreground mt-3 max-w-xl mx-auto relative">
                Open a verified Vortek account in under two minutes. Fund in stablecoins, pick a plan, and start earning today.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3 relative">
                <Link to={ctaHref}>
                  <MagneticButton>
                    <Button size="lg" className="bg-gradient-gold text-accent-foreground hover:opacity-95 shadow-gold px-8 h-12">
                      {user ? "Go to dashboard" : "Open my account"}
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  </MagneticButton>
                </Link>
              </div>
            </div>
          </Reveal>
        </main>

        <SiteFooter />
      </div>
    </>
  );
}
