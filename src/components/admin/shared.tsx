import { createContext, useContext, useState } from "react";
import { Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { InlineError } from "@/components/common/States";
import { Field } from "@/components/common/Primitives";

type SecurityContextValue = {
  expiresAt: number | null;
  markRequired: () => void;
};

export const AdminSecurityContext = createContext<SecurityContextValue>({
  expiresAt: null,
  markRequired: () => {},
});

export const useAdminSecurity = () => useContext(AdminSecurityContext);

export function handleAdminError(error: unknown, markRequired: () => void): string {
  if (error instanceof ApiError && error.code === "security_check_required") {
    markRequired();
    return "Confirm your password above to continue.";
  }
  return errorMessage(error);
}

export function AdminSecurityBanner({ onVerified }: { onVerified: (expiresAt: number) => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { expiresAt } = useAdminSecurity();

  const fresh = expiresAt !== null && expiresAt > Date.now();

  return (
    <div className={`rounded-xl border px-4 py-3 ${fresh ? "border-success/30 bg-success/5" : "border-warning/30 bg-warning/5"}`}>
      {fresh ? (
        <p className="flex items-center gap-2 text-xs text-success">
          <ShieldCheck className="h-4 w-4" aria-hidden /> Sensitive actions unlocked until {new Date(expiresAt).toLocaleTimeString()}.
        </p>
      ) : (
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setError(null);
            try {
              const result = await api.post<{ expiresAt: string }>("/api/auth/security-check", { password });
              setPassword("");
              onVerified(new Date(result.expiresAt).getTime());
            } catch (caught) {
              setError(errorMessage(caught));
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="flex-1">
            <p className="flex items-center gap-1.5 text-xs font-medium text-warning">
              <LockKeyhole className="h-3.5 w-3.5" aria-hidden /> Confirm your password to approve money movements, adjust balances or change settings.
            </p>
            <div className="mt-2 max-w-sm">
              <Field label="Super Admin password" htmlFor="admin-security-password">
                <Input
                  id="admin-security-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Confirm to unlock for 10 minutes"
                  className="h-10"
                />
              </Field>
            </div>
            <InlineError message={error} />
          </div>
          <Button type="submit" disabled={busy || !password} variant="outline">
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <ShieldCheck className="mr-2 h-4 w-4" aria-hidden />}
            Unlock
          </Button>
        </form>
      )}
    </div>
  );
}

export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  destructive = false,
  withAmount = false,
  busy = false,
  error,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  withAmount?: boolean;
  busy?: boolean;
  error?: string | null;
  onSubmit: (input: { reason: string; amountUsd?: number }) => void;
}) {
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState("");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {withAmount ? (
            <Field label="Amount (USD, use a minus for a debit)" htmlFor="reason-amount">
              <Input id="reason-amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value.replace(/[^\d.-]/g, ""))} placeholder="100.00" />
            </Field>
          ) : null}
          <Field label="Reason (required, recorded in the audit log)" htmlFor="reason-text">
            <Textarea id="reason-text" rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Why is this change needed?" />
          </Field>
          <InlineError message={error ?? null} />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={busy || reason.trim().length < 4 || (withAmount && !Number(amount))}
            onClick={() => onSubmit({ reason: reason.trim(), amountUsd: withAmount ? Number(amount) : undefined })}
          >
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
