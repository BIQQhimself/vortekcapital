import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { KeyRound, Loader2, LogOut, ShieldCheck, Ticket, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { api, errorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Money, SimulatedTag, StatusPill } from "@/components/common/Primitives";
import { InlineError, InlineNote } from "@/components/common/States";
import { dateOnly } from "@/lib/format";
import { InstallAppCard } from "@/components/common/InstallAppCard";

export default function Settings() {
  const { user, session, logout, refresh } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [passwordForm, setPasswordForm] = useState({ current: "", next: "", confirm: "" });
  const [pinForm, setPinForm] = useState({ password: "", pin: "", confirm: "" });
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [voucherCode, setVoucherCode] = useState("");
  const [voucherError, setVoucherError] = useState<string | null>(null);

  const changePassword = useMutation({
    mutationFn: () => api.post("/api/auth/password", { currentPassword: passwordForm.current, newPassword: passwordForm.next }),
    onSuccess: async () => {
      toast.success("Password updated");
      setPasswordForm({ current: "", next: "", confirm: "" });
      setPasswordError(null);
      await refresh();
    },
    onError: (caught) => setPasswordError(errorMessage(caught)),
  });

  const savePin = useMutation({
    mutationFn: () => api.post("/api/auth/pin", { pin: pinForm.pin, password: pinForm.password }),
    onSuccess: async () => {
      toast.success("Withdrawal PIN saved", { description: "It is stored hashed and never shown to staff." });
      setPinForm({ password: "", pin: "", confirm: "" });
      setPinError(null);
      await refresh();
    },
    onError: (caught) => setPinError(errorMessage(caught)),
  });

  const redeem = useMutation({
    mutationFn: () => api.post<{ amountUsd: number }>("/api/vouchers/redeem", { code: voucherCode.trim() }),
    onSuccess: async (result) => {
      toast.success("Voucher redeemed", { description: `${result.amountUsd.toLocaleString("en-US", { style: "currency", currency: "USD" })} test credit added.` });
      setVoucherCode("");
      setVoucherError(null);
      await refresh();
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    },
    onError: (caught) => setVoucherError(errorMessage(caught)),
  });

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Account</p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage your sign-in, withdrawal PIN and staging profile.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel">
          <div className="panel-header">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <UserRound className="h-4 w-4 text-primary" aria-hidden /> Profile
            </h2>
            <SimulatedTag label="Test account" />
          </div>
          <div className="panel-body space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-muted-foreground">Name</span>
              <span>{user.fullName}</span>
            </div>
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-muted-foreground">Email</span>
              <span className="truncate">{user.email}</span>
            </div>
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-muted-foreground">Role</span>
              <span className="capitalize">{user.role === "admin" ? "Super Admin" : "Tester"}</span>
            </div>
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-muted-foreground">Member since</span>
              <span>{dateOnly(user.createdAt)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Available balance</span>
              <Money value={user.availableUsd} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Reserved</span>
              <Money value={user.reservedUsd} />
            </div>
            <Button
              variant="outline"
              className="mt-2 w-full"
              onClick={async () => {
                await logout();
                queryClient.clear();
                navigate("/");
              }}
            >
              <LogOut className="mr-2 h-4 w-4" aria-hidden /> Sign out
            </Button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <KeyRound className="h-4 w-4 text-primary" aria-hidden /> Password
            </h2>
          </div>
          <div className="panel-body space-y-3">
            <Field label="Current password" htmlFor="pw-current">
              <Input id="pw-current" type="password" autoComplete="current-password" value={passwordForm.current} onChange={(event) => setPasswordForm({ ...passwordForm, current: event.target.value })} />
            </Field>
            <Field label="New password" htmlFor="pw-next" hint="At least 10 characters.">
              <Input id="pw-next" type="password" autoComplete="new-password" value={passwordForm.next} onChange={(event) => setPasswordForm({ ...passwordForm, next: event.target.value })} />
            </Field>
            <Field label="Confirm new password" htmlFor="pw-confirm">
              <Input id="pw-confirm" type="password" autoComplete="new-password" value={passwordForm.confirm} onChange={(event) => setPasswordForm({ ...passwordForm, confirm: event.target.value })} />
            </Field>
            <InlineError message={passwordError ?? (passwordForm.next && passwordForm.next !== passwordForm.confirm ? "Passwords do not match." : null)} />
            <Button
              disabled={changePassword.isPending || !passwordForm.current || passwordForm.next.length < 10 || passwordForm.next !== passwordForm.confirm}
              onClick={() => changePassword.mutate()}
            >
              {changePassword.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null} Update password
            </Button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden /> Withdrawal PIN
            </h2>
            {user.pinSet ? <StatusPill status="approved" label="PIN set" /> : <StatusPill status="pending" label="Not set" />}
          </div>
          <div className="panel-body space-y-3">
            {session?.pin?.lockedUntil ? (
              <p className="rounded-lg border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-warning">
                PIN attempts are locked until {new Date(session.pin.lockedUntil).toLocaleTimeString()}.
              </p>
            ) : null}
            <p className="text-sm text-muted-foreground">Choose a 6-digit PIN privately. Support can start a reset but can never see or set it for you.</p>
            <Field label="Account password" htmlFor="pin-password-settings">
              <Input id="pin-password-settings" type="password" autoComplete="current-password" value={pinForm.password} onChange={(event) => setPinForm({ ...pinForm, password: event.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={user.pinSet ? "New PIN" : "PIN"} htmlFor="pin-new-settings">
                <Input id="pin-new-settings" inputMode="numeric" maxLength={6} value={pinForm.pin} onChange={(event) => setPinForm({ ...pinForm, pin: event.target.value.replace(/\D/g, "") })} />
              </Field>
              <Field label="Confirm PIN" htmlFor="pin-confirm-settings">
                <Input id="pin-confirm-settings" inputMode="numeric" maxLength={6} value={pinForm.confirm} onChange={(event) => setPinForm({ ...pinForm, confirm: event.target.value.replace(/\D/g, "") })} />
              </Field>
            </div>
            <InlineError message={pinError ?? (pinForm.pin && pinForm.pin !== pinForm.confirm ? "PINs do not match." : null)} />
            <Button
              disabled={savePin.isPending || pinForm.pin.length !== 6 || pinForm.pin !== pinForm.confirm || !pinForm.password}
              onClick={() => savePin.mutate()}
            >
              {savePin.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null} {user.pinSet ? "Change PIN" : "Set PIN"}
            </Button>
            <InlineNote>Never send your PIN in chat or email. Staff will never ask for it.</InlineNote>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Ticket className="h-4 w-4 text-primary" aria-hidden /> Redeem a voucher
            </h2>
            <SimulatedTag label="Test credit" />
          </div>
          <div className="panel-body space-y-3">
            <p className="text-sm text-muted-foreground">Each voucher code works once. Test credits are simulated and cannot be withdrawn as cash.</p>
            <Field label="Voucher code" htmlFor="voucher-redeem">
              <Input id="voucher-redeem" value={voucherCode} onChange={(event) => setVoucherCode(event.target.value.toUpperCase())} placeholder="VORTEK-TEST-CODE" className="font-mono" />
            </Field>
            <InlineError message={voucherError} />
            <Button disabled={redeem.isPending || voucherCode.trim().length < 4} onClick={() => redeem.mutate()}>
              {redeem.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null} Redeem code
            </Button>
          </div>
        </section>

        <InstallAppCard />

        <section className="panel">
          <div className="panel-header">
            <h2 className="text-sm font-semibold">Staging environment</h2>
          </div>
          <div className="panel-body space-y-2 text-sm text-muted-foreground">
            <p>This build runs with simulated balances, testnet deposit addresses and manual payouts. Nothing here is a live financial service.</p>
            <p>Email confirmations are captured in a staging outbox. Support replies and account notices stay in-app.</p>
            <p>Market quotes: CoinGecko free API, cached server-side. Replay prices are labelled simulated.</p>
            <Button asChild variant="outline" size="sm" className="mt-2">
              <a href="/api/health" target="_blank" rel="noreferrer">
                View environment health
              </a>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
