import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { TrendingUp } from "lucide-react";

export default function Auth() {
  const [isLoading, setIsLoading] = useState(false);
  const { signIn, signUp } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [signupData, setSignupData] = useState({
    email: "", password: "", fullName: "", phone: "", referralCode: ""
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const { error } = await signIn(loginData.email, loginData.password);
    if (error) {
      toast({ title: "Login failed", description: error.message, variant: "destructive" });
    } else {
      navigate("/dashboard");
    }
    setIsLoading(false);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const { error } = await signUp(
      signupData.email, signupData.password, signupData.fullName, 
      signupData.phone, signupData.referralCode
    );
    if (error) {
      toast({ title: "Signup failed", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Account created!", description: "Welcome to ELEMENTRAPO FINANCIALS" });
      navigate("/dashboard");
    }
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center">
              <TrendingUp className="h-7 w-7 text-primary-foreground" />
            </div>
            <div className="text-left">
              <h1 className="font-display font-black text-2xl text-foreground">ELEMENTRAPO</h1>
              <p className="text-sm text-muted-foreground">FINANCIALS SOLUTIONS Inc</p>
            </div>
          </div>
        </div>

        <Card className="glass-card">
          <Tabs defaultValue="login">
            <CardHeader>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Login</TabsTrigger>
                <TabsTrigger value="signup">Sign Up</TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent>
              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div><Label>Email</Label><Input type="email" value={loginData.email} onChange={(e) => setLoginData({...loginData, email: e.target.value})} required /></div>
                  <div><Label>Password</Label><Input type="password" value={loginData.password} onChange={(e) => setLoginData({...loginData, password: e.target.value})} required /></div>
                  <Button type="submit" className="w-full" disabled={isLoading}>{isLoading ? "Signing in..." : "Sign In"}</Button>
                </form>
              </TabsContent>
              <TabsContent value="signup">
                <form onSubmit={handleSignup} className="space-y-4">
                  <div><Label>Full Name</Label><Input value={signupData.fullName} onChange={(e) => setSignupData({...signupData, fullName: e.target.value})} required /></div>
                  <div><Label>Email</Label><Input type="email" value={signupData.email} onChange={(e) => setSignupData({...signupData, email: e.target.value})} required /></div>
                  <div><Label>Phone (Optional)</Label><Input value={signupData.phone} onChange={(e) => setSignupData({...signupData, phone: e.target.value})} /></div>
                  <div><Label>Password</Label><Input type="password" value={signupData.password} onChange={(e) => setSignupData({...signupData, password: e.target.value})} required minLength={6} /></div>
                  <div><Label>Referral/Bonus Code (Optional)</Label><Input value={signupData.referralCode} onChange={(e) => setSignupData({...signupData, referralCode: e.target.value})} /></div>
                  <Button type="submit" className="w-full" disabled={isLoading}>{isLoading ? "Creating account..." : "Create Account"}</Button>
                </form>
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}
