import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Brand } from "@/components/layout/Brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InlineError, InlineNote } from "@/components/common/States";
import { Field, SimulatedTag } from "@/components/common/Primitives";
import { errorMessage } from "@/lib/api";

export default function Auth() {
  const { user, login, register, loading } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = params.get("next") || "/dashboard";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ email: "", password: "", fullName: "", phone: "", inviteCode: "" });

  if (!loading && user) return <Navigate to={user.role === "admin" ? "/admin" : next} replace />;

  const submit = async (mode: "login" | "register") => {
    setBusy(true);
    setError(null);
    try {
      if (mode === "login") {
        await login(form.email, form.password);
      } else {
        await register({ email: form.email, password: form.password, fullName: form.fullName, phone: form.phone, inviteCode: form.inviteCode });
      }
      navigate(next, { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Brand />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-2xl font-semibold tracking-tight">Sign in to Vortek Capital</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Private staging workspace for invited testers.</p>

          <Tabs defaultValue="login" className="mt-6">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Sign in</TabsTrigger>
              <TabsTrigger value="register">Create account</TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="mt-5 space-y-4">
              <Field label="Email" htmlFor="login-email">
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  placeholder="you@example.com"
                  className="h-11"
                />
              </Field>
              <Field label="Password" htmlFor="login-password">
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  placeholder="Your password"
                  className="h-11"
                  onKeyDown={(event) => event.key === "Enter" && submit("login")}
                />
              </Field>
              <InlineError message={error} />
              <Button className="w-full" size="lg" disabled={busy} onClick={() => submit("login")} data-testid="login-submit">
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                Sign in
              </Button>
            </TabsContent>

            <TabsContent value="register" className="mt-5 space-y-4">
              <Field label="Invite code" htmlFor="invite" hint="Single-use code from the staging lead.">
                <Input
                  id="invite"
                  value={form.inviteCode}
                  onChange={(event) => setForm({ ...form, inviteCode: event.target.value.toUpperCase() })}
                  placeholder="VORTEK-XXXX-XXXX"
                  className="h-11 font-mono text-sm uppercase"
                  autoComplete="off"
                />
              </Field>
              <Field label="Full name" htmlFor="name">
                <Input id="name" value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} className="h-11" autoComplete="name" />
              </Field>
              <Field label="Email" htmlFor="reg-email">
                <Input id="reg-email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="h-11" autoComplete="email" />
              </Field>
              <Field label="Password" htmlFor="reg-password" hint="At least 10 characters.">
                <Input
                  id="reg-password"
                  type="password"
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  className="h-11"
                  autoComplete="new-password"
                />
              </Field>
              <InlineError message={error} />
              <Button className="w-full" size="lg" disabled={busy} onClick={() => submit("register")} data-testid="register-submit">
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                Create account <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
              </Button>
              <InlineNote>Accounts are for private testing. Balances start empty until test credits or a voucher are added.</InlineNote>
            </TabsContent>
          </Tabs>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            <Link to="/" className="underline underline-offset-4 hover:text-foreground">
              Back to overview
            </Link>
          </p>
        </div>
      </div>

      <div className="hidden border-l border-border bg-surface lg:flex lg:flex-col lg:justify-between">
        <div className="surface-grid flex-1 p-10">
          <SimulatedTag label="Staging disclosure" />
          <h2 className="mt-5 max-w-sm text-2xl font-semibold leading-snug">Before you start, know what you are testing.</h2>
          <ul className="mt-6 max-w-md space-y-4 text-sm text-muted-foreground">
            <li>
              <strong className="font-medium text-foreground">Balances are simulated.</strong> Test credits are not money and cannot be withdrawn as
              real funds.
            </li>
            <li>
              <strong className="font-medium text-foreground">Settlements are simulated.</strong> Trades, plan results and payouts are generated for
              testing only.
            </li>
            <li>
              <strong className="font-medium text-foreground">Quotes are labelled.</strong> Genuine crypto quotes show CoinGecko and a timestamp.
              Replay prices are marked simulated.
            </li>
          </ul>
        </div>
        <div className="border-t border-border p-10 text-xs text-muted-foreground">
          Need access? Ask the staging lead for a single-use invite code. Never share your withdrawal PIN with anyone, including support.
        </div>
      </div>
    </div>
  );
}
