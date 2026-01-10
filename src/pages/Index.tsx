import { useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Shield, Clock, Users } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { IntroSplash } from "@/components/layout/IntroSplash";
import vortekLogo from "@/assets/vortek-logo.jpeg";

export default function Index() {
  const { user } = useAuth();
  const [showSplash, setShowSplash] = useState(() => {
    return !sessionStorage.getItem('vortek-intro-seen');
  });

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <>
      {showSplash && <IntroSplash onComplete={handleSplashComplete} />}
      
      <div className="min-h-screen bg-background relative overflow-hidden">
        {/* Video Background */}
        <video
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
        >
          <source src="/videos/intro-video.mp4" type="video/mp4" />
        </video>
        
        {/* Content Overlay */}
        <div className="relative z-10">
          <nav className="border-b border-border bg-card/50 backdrop-blur-lg fixed top-0 w-full z-50">
            <div className="container mx-auto px-4 h-16 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img 
                  src={vortekLogo} 
                  alt="Vortek Logo" 
                  className="w-12 h-12 rounded-xl object-cover shadow-md shadow-primary/20"
                />
                <div>
                  <h1 className="font-display font-black text-xl tracking-tight">VORTEK</h1>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Investment Inc</p>
                </div>
              </div>
              <div className="flex gap-2">
                {user ? (
                  <Link to="/dashboard"><Button>Dashboard</Button></Link>
                ) : (
                  <Link to="/auth"><Button>Get Started</Button></Link>
                )}
              </div>
            </div>
          </nav>

          <section className="pt-32 pb-20 px-4">
            <div className="container mx-auto text-center">
              {/* Company Rebrand Notice */}
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/30 mb-8 backdrop-blur-sm">
                <span className="text-sm text-primary font-medium">⚡ Formerly ELEMENTRAPO - Rebranded to meet global standards</span>
              </div>
              
              <h1 className="text-4xl md:text-6xl lg:text-7xl font-display font-black mb-6">
                <span className="gold-text">Grow Your Wealth</span>
                <br />With Smart Investments
              </h1>
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
                Join thousands of investors earning 15% daily returns with our secure investment platform.
              </p>
              <Link to={user ? "/dashboard" : "/auth"}>
                <Button size="lg" className="text-lg px-8 py-6">
                  {user ? "Go to Dashboard" : "Start Investing Today"}
                </Button>
              </Link>
            </div>
          </section>

          <section className="py-20 px-4 bg-card/50 backdrop-blur-sm">
            <div className="container mx-auto grid md:grid-cols-3 gap-8">
              {[
                { icon: Shield, title: "Secure Platform", desc: "Bank-grade security for your investments" },
                { icon: Clock, title: "15% Daily Returns", desc: "Consistent daily profits on all plans" },
                { icon: Users, title: "24/7 Support", desc: "Dedicated support team always available" },
              ].map((f) => (
                <div key={f.title} className="text-center p-6">
                  <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <f.icon className="h-8 w-8 text-primary" />
                  </div>
                  <h3 className="text-xl font-bold mb-2">{f.title}</h3>
                  <p className="text-muted-foreground">{f.desc}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
