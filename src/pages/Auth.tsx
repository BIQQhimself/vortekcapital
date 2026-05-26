import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { PasswordInput } from "@/components/ui/password-input";
import vortekLogo from "@/assets/vortek-logo.jpeg";

function ForgotPasswordButton() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setSent(true);
      toast({ title: "Email sent!", description: "Check your inbox for the reset link." });
    }
    setLoading(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setSent(false); }}
        className="w-full text-center text-sm text-primary hover:underline mt-2"
      >
        Forgot your password?
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>
              {sent
                ? "A password reset link has been sent to your email. Please check your inbox."
                : "Enter your email address and we'll send you a link to reset your password."}
            </DialogDescription>
          </DialogHeader>
          {!sent ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="reset-email">Email</Label>
                <Input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                  className="bg-input"
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Sending..." : "Send Reset Link"}
              </Button>
            </form>
          ) : (
            <Button className="w-full" onClick={() => setOpen(false)}>
              Done
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function Auth() {
  const [isLoading, setIsLoading] = useState(false);
  const { signIn, signUp, user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [signupData, setSignupData] = useState({
    email: "", password: "", fullName: "", phone: "", referralCode: ""
  });

  // Redirect if already logged in
  if (user) {
    navigate("/dashboard");
    return null;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const { error } = await signIn(loginData.email, loginData.password);
      if (error) {
        toast({ title: "Login failed", description: error.message, variant: "destructive" });
      } else {
        toast({ title: "Welcome back!", description: "Successfully logged in" });
        navigate("/dashboard");
      }
    } catch (err: any) {
      toast({ title: "Login failed", description: err.message || "An error occurred", variant: "destructive" });
    }
    
    setIsLoading(false);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!signupData.fullName.trim()) {
      toast({ title: "Error", description: "Please enter your full name", variant: "destructive" });
      return;
    }
    
    if (!signupData.email.trim()) {
      toast({ title: "Error", description: "Please enter your email", variant: "destructive" });
      return;
    }
    
    if (signupData.password.length < 6) {
      toast({ title: "Error", description: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    
    setIsLoading(true);
    
    try {
      const { error } = await signUp(
        signupData.email.trim(), 
        signupData.password, 
        signupData.fullName.trim(), 
        signupData.phone.trim() || undefined, 
        signupData.referralCode.trim() || undefined
      );
      
      if (error) {
        if (error.message?.includes("already registered")) {
          toast({ title: "Account exists", description: "This email is already registered. Please login instead.", variant: "destructive" });
        } else {
          toast({ title: "Signup failed", description: error.message, variant: "destructive" });
        }
      } else {
        // Send welcome email
        try {
          await supabase.functions.invoke('send-admin-notification', {
            body: {
              type: 'welcome',
              data: {
                userEmail: signupData.email.trim(),
                userName: signupData.fullName.trim(),
                timestamp: new Date().toLocaleString()
              }
            }
          });
        } catch (emailError) {
          console.error('Error sending welcome email:', emailError);
        }
        
        toast({ title: "Account created!", description: "Welcome to Vortek Trading" });
        navigate("/dashboard");
      }
    } catch (err: any) {
      toast({ title: "Signup failed", description: err.message || "An error occurred", variant: "destructive" });
    }
    
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 overflow-hidden">
      {/* Video Background */}
      <video
        autoPlay
        loop
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover z-0"
      >
        <source src="/videos/intro-video.mp4" type="video/mp4" />
      </video>
      
      {/* Overlay */}
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-10" />

      <div className="w-full max-w-md relative z-20">
        <div className="text-center mb-8">
          <span className="eyebrow justify-center mb-3">Vortek Capital · Live</span>
          <div className="inline-flex items-center gap-3 mb-2">
            <img
              src={vortekLogo}
              alt="Vortek Logo"
              className="w-16 h-16 rounded-xl object-cover shadow-gold ring-1 ring-accent/40"
            />
            <div className="text-left">
              <h1 className="font-display font-black text-3xl tracking-tight leading-none">
                <span className="prestige-text">VORTEK</span>
              </h1>
              <p className="text-[10px] text-muted-foreground uppercase tracking-[0.3em] mt-1">
                Prestige Trading Desk
              </p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-3">
            Institutional-grade digital asset management.
          </p>
        </div>

        <Card className="prestige-card backdrop-blur-xl">
          <Tabs defaultValue="login">
            <CardHeader>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Sign in</TabsTrigger>
                <TabsTrigger value="signup">Open account</TabsTrigger>
              </TabsList>
            </CardHeader>

            <CardContent>
              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <Label htmlFor="login-email">Email</Label>
                    <Input 
                      id="login-email"
                      type="email" 
                      value={loginData.email} 
                      onChange={(e) => setLoginData({...loginData, email: e.target.value})} 
                      required 
                      className="bg-input"
                    />
                  </div>
                  <div>
                    <Label htmlFor="login-password">Password</Label>
                    <PasswordInput
                      id="login-password"
                      value={loginData.password}
                      onChange={(e) => setLoginData({...loginData, password: e.target.value})}
                      required
                      className="bg-input"
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading ? "Signing in..." : "Sign In"}
                  </Button>
                  <ForgotPasswordButton />
                </form>
              </TabsContent>
              <TabsContent value="signup">
                <form onSubmit={handleSignup} className="space-y-4">
                  <div>
                    <Label htmlFor="signup-name">Full Name *</Label>
                    <Input 
                      id="signup-name"
                      value={signupData.fullName} 
                      onChange={(e) => setSignupData({...signupData, fullName: e.target.value})} 
                      required 
                      className="bg-input"
                      placeholder="Enter your full name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="signup-email">Email *</Label>
                    <Input 
                      id="signup-email"
                      type="email" 
                      value={signupData.email} 
                      onChange={(e) => setSignupData({...signupData, email: e.target.value})} 
                      required 
                      className="bg-input"
                      placeholder="you@example.com"
                    />
                  </div>
                  <div>
                    <Label htmlFor="signup-phone">Phone (Optional)</Label>
                    <Input 
                      id="signup-phone"
                      value={signupData.phone} 
                      onChange={(e) => setSignupData({...signupData, phone: e.target.value})} 
                      className="bg-input"
                      placeholder="+1234567890"
                    />
                  </div>
                  <div>
                    <Label htmlFor="signup-password">Password * (min 6 characters)</Label>
                    <PasswordInput
                      id="signup-password"
                      value={signupData.password}
                      onChange={(e) => setSignupData({...signupData, password: e.target.value})}
                      required
                      minLength={6}
                      className="bg-input"
                      placeholder="••••••••"
                    />
                  </div>
                  <div>
                    <Label htmlFor="signup-referral">Referral/Bonus Code (Optional)</Label>
                    <Input 
                      id="signup-referral"
                      value={signupData.referralCode} 
                      onChange={(e) => setSignupData({...signupData, referralCode: e.target.value})} 
                      className="bg-input"
                      placeholder="Enter code if you have one"
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading ? "Creating account..." : "Create Account"}
                  </Button>
                </form>
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}
