import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, LockKeyhole, Mail, ShieldCheck, Sparkles, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Brand, BrandMark } from "@/components/layout/Brand";
import { ThemeToggle } from "@/components/layout/PublicChrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InlineError } from "@/components/common/States";
import { Field, SimulatedTag } from "@/components/common/Primitives";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

type Errors = Partial<Record<"email" | "password" | "fullName" | "inviteCode", string>>;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Auth() {
  const { user, login, register, loading } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = params.get("next") || "/dashboard";
  const expired = params.get("expired") === "1";
  const [tab, setTab] = useState<"login" | "register">("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ email: "", password: "", fullName: "", phone: "", inviteCode: "" });

  const passwordToggle = useMemo(
    () => (
      <button
        type="button"
        onClick={() => setShowPassword((value) => !value)}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
        aria-label={showPassword ? "Hide password" : "Show password"}
        aria-pressed={showPassword}
      >
        {showPassword ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
      </button>
    ),
    [showPassword],
  );

  if (!loading && user) return <Navigate to={user.role === "admin" ? "/admin" : next} replace />;

  const validate = (mode: "login" | "register") => {
    const nextErrors: Errors = {};
    if (!emailPattern.test(form.email.trim())) nextErrors.email = "Enter a valid email address.";
    if (!form.password) nextErrors.password = "Enter your password.";
    else if (mode === "register" && form.password.length < 10) nextErrors.password = "Use at least 10 characters.";
    if (mode === "register" && !form.fullName.trim()) nextErrors.fullName = "Enter your full name.";
    if (mode === "register" && !form.inviteCode.trim()) nextErrors.inviteCode = "Enter the invite code from your staging lead.";
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const submit = async (mode: "login" | "register") => {
    setError(null);
    if (!validate(mode)) return;
    setBusy(true);
    try {
      if (mode === "login") {
        await login(form.email.trim(), form.password);
      } else {
        await register({
          email: form.email.trim(),
          password: form.password,
          fullName: form.fullName.trim(),
          phone: form.phone,
          inviteCode: form.inviteCode.trim().toUpperCase(),
        });
      }
      navigate(next, { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[1.02fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-border bg-surface lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="pointer-events-none absolute inset-0 surface-grid opacity-60" aria-hidden />
        <div className="pointer-events-none absolute -left-24 top-24 h-80 w-80 rounded-full bg-primary/10 blur-3xl" aria-hidden />
        <div className="relative">
          <Brand />
        </div>
        <div className="relative max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-[11px] text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden /> Intelligence. Precision. Performance.
          </span>
          <h1 className="mt-5 font-display text-3xl font-semibold leading-tight tracking-tight xl:text-4xl">
            A disciplined place to test <span className="platinum-text">every financial flow.</span>
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Deposits, trades, plans, withdrawals and support — with simulated balances and labelled data. Nothing here moves real money.
          </p>
          <ul className="mt-7 space-y-4">
            {[
              { icon: ShieldCheck, title: "Simulated balances", body: "Test credits only. No mainnet funds, no real payouts." },
              { icon: LockKeyhole, title: "Private by design", body: "Choose your withdrawal PIN privately. Staff never see it." },
              { icon: KeyRound, title: "Invite-only access", body: "A single-use code from the staging lead is required." },
            ].map((item) => (
              <li key={item.title} className="flex gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10">
                  <item.icon className="h-4 w-4 text-primary" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative max-w-sm text-[11px] leading-relaxed text-muted-foreground/80">
          Vortek Capital staging build. Not a live exchange, broker or investment adviser. By signing in you agree to the{" "}
          <Link to="/terms" className="underline underline-offset-4 hover:text-foreground">terms</Link> and{" "}
          <Link to="/privacy" className="underline underline-offset-4 hover:text-foreground">privacy notice</Link>.
        </p>
        <BrandMark className="pointer-events-none absolute -bottom-16 -right-16 h-72 w-72 opacity-[0.04]" title="" />
      </aside>

      <div className="flex min-h-screen flex-col px-5 py-6 sm:px-8">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <Brand />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle className="h-9 w-9" />
            <Link to="/" className="text-xs text-muted-foreground hover:text-foreground">
              Overview
            </Link>
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <div className="flex items-center gap-2">
            <SimulatedTag label="Private staging" />
            <span className="text-[11px] text-muted-foreground">Simulated funds only</span>
          </div>
          <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight">Sign in to Vortek Capital</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">Use the credentials from your staging invitation.</p>

          {expired ? (
            <div role="status" className="mt-4 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
              Your session expired. Sign in again to continue where you left off.
            </div>
          ) : null}

          <Tabs value={tab} onValueChange={(value) => { setTab(value as "login" | "register"); setError(null); setErrors({}); }} className="mt-6">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Sign in</TabsTrigger>
              <TabsTrigger value="register">Create account</TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="mt-5 space-y-4">
              <Field label="Email" htmlFor="login-email" error={errors.email}>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input
                    id="login-email"
                    data-testid="login-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    placeholder="you@example.com"
                    className="h-11 pl-9"
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "login-email-error" : undefined}
                  />
                </div>
              </Field>
              <Field label="Password" htmlFor="login-password" error={errors.password}>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input
                    id="login-password"
                    data-testid="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={form.password}
                    onChange={(event) => setForm({ ...form, password: event.target.value })}
                    placeholder="Your password"
                    className="h-11 pl-9 pr-11"
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? "login-password-error" : undefined}
                    onKeyDown={(event) => event.key === "Enter" && submit("login")}
                  />
                  {passwordToggle}
                </div>
              </Field>
              <InlineError message={error} />
              <Button className="w-full" size="lg" disabled={busy} onClick={() => submit("login")} data-testid="login-submit">
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                {busy ? "Signing in…" : "Sign in"}
              </Button>
              <p className="text-center text-[11px] text-muted-foreground">
                Trouble signing in? Ask your staging lead to start a password reset. Support never asks for your password or PIN.
              </p>
            </TabsContent>

            <TabsContent value="register" className="mt-5 space-y-4">
              <Field label="Invite code" htmlFor="invite" hint="Single-use code from the staging lead." error={errors.inviteCode}>
                <Input
                  id="invite"
                  value={form.inviteCode}
                  onChange={(event) => setForm({ ...form, inviteCode: event.target.value.toUpperCase() })}
                  placeholder="VORTEK-XXXX-XXXX"
                  className="h-11 font-mono text-sm uppercase tracking-wider"
                  autoComplete="off"
                  aria-invalid={Boolean(errors.inviteCode)}
                />
              </Field>
              <Field label="Full name" htmlFor="name" error={errors.fullName}>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input
                    id="name"
                    value={form.fullName}
                    onChange={(event) => setForm({ ...form, fullName: event.target.value })}
                    className="h-11 pl-9"
                    autoComplete="name"
                    aria-invalid={Boolean(errors.fullName)}
                  />
                </div>
              </Field>
              <Field label="Email" htmlFor="reg-email" error={errors.email}>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input
                    id="reg-email"
                    data-testid="register-email"
                    type="email"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    className="h-11 pl-9"
                    autoComplete="email"
                    aria-invalid={Boolean(errors.email)}
                  />
                </div>
              </Field>
              <Field label="Password" htmlFor="reg-password" hint="At least 10 characters." error={errors.password}>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input
                    id="reg-password"
                    data-testid="register-password"
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(event) => setForm({ ...form, password: event.target.value })}
                    className="h-11 pl-9 pr-11"
                    autoComplete="new-password"
                    aria-invalid={Boolean(errors.password)}
                  />
                  {passwordToggle}
                </div>
              </Field>
              <InlineError message={error} />
              <Button className="w-full" size="lg" disabled={busy} onClick={() => submit("register")} data-testid="register-submit">
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                {busy ? "Creating account…" : "Create account"} {busy ? null : <ArrowRight className="ml-2 h-4 w-4" aria-hidden />}
              </Button>
              <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
                Accounts are for private testing. Balances start empty until test credits or a voucher are added.
              </p>
            </TabsContent>
          </Tabs>

          <p className={cn("mt-6 text-center text-[11px] text-muted-foreground", tab === "register" && "hidden")}>
            New to Vortek? <button type="button" onClick={() => setTab("register")} className="text-primary hover:underline">Use an invite code</button>
          </p>
        </div>
      </div>
    </div>
  );
}
