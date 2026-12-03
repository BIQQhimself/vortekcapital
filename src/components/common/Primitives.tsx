import { AlertCircle, ArrowDownRight, ArrowUpRight, Check, CheckCircle2, Clock, Copy, FlaskConical, MinusCircle, XCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usd } from "@/lib/format";
import { timeAgo } from "@/lib/format";

type Tone = "neutral" | "info" | "success" | "warning" | "danger";

const toneClass: Record<Tone, string> = {
  neutral: "border-border bg-muted/60 text-muted-foreground",
  info: "border-primary/30 bg-primary/10 text-primary",
  success: "border-success/35 bg-success/10 text-success",
  warning: "border-warning/35 bg-warning/10 text-warning",
  danger: "border-destructive/35 bg-destructive/10 text-destructive",
};

const statusMap: Record<string, { tone: Tone; label: string; icon: React.ComponentType<{ className?: string }> }> = {
  awaiting_payment: { tone: "neutral", label: "Awaiting payment", icon: Clock },
  pending: { tone: "warning", label: "Pending", icon: Clock },
  review: { tone: "warning", label: "In review", icon: AlertCircle },
  approved: { tone: "info", label: "Approved", icon: CheckCircle2 },
  rejected: { tone: "danger", label: "Rejected", icon: XCircle },
  expired: { tone: "neutral", label: "Expired", icon: MinusCircle },
  payout_confirmed: { tone: "success", label: "Paid", icon: CheckCircle2 },
  declined: { tone: "danger", label: "Declined", icon: XCircle },
  open: { tone: "info", label: "Open", icon: Clock },
  paused: { tone: "warning", label: "Settlement paused", icon: AlertCircle },
  won: { tone: "success", label: "Won", icon: CheckCircle2 },
  lost: { tone: "danger", label: "Lost", icon: XCircle },
  void: { tone: "neutral", label: "Voided", icon: MinusCircle },
  active: { tone: "info", label: "Active", icon: Clock },
  matured: { tone: "success", label: "Matured", icon: CheckCircle2 },
  waiting: { tone: "warning", label: "Awaiting you", icon: Clock },
  closed: { tone: "neutral", label: "Closed", icon: MinusCircle },
  settled: { tone: "neutral", label: "Settled", icon: Check },
};

export function StatusPill({ status, label, className }: { status: string; label?: string; className?: string }) {
  const config = statusMap[status] ?? { tone: "neutral" as Tone, label: status.replace(/_/g, " "), icon: AlertCircle };
  const Icon = config.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize", toneClass[config.tone], className)}>
      <Icon className="h-3 w-3" aria-hidden />
      {label ?? config.label}
    </span>
  );
}

export function Money({
  value,
  sign = false,
  className,
  colorize = false,
  decimals,
}: {
  value: number | null | undefined;
  sign?: boolean;
  className?: string;
  colorize?: boolean;
  decimals?: number;
}) {
  const numeric = value ?? 0;
  return (
    <span
      className={cn(
        "figure",
        colorize && numeric > 0 && "text-up",
        colorize && numeric < 0 && "text-down",
        className,
      )}
    >
      {usd(value, { sign, decimals })}
    </span>
  );
}

export function ChangeBadge({ value, label = "24h change" }: { value: number | null; label?: string }) {
  if (value === null || !Number.isFinite(value)) {
    return (
      <span className="text-xs text-muted-foreground" title={label} aria-label={`${label} unavailable`}>
        —
      </span>
    );
  }
  const up = value >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("figure inline-flex items-center gap-0.5 text-xs font-medium", up ? "text-up" : "text-down")} title={label}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {up ? "+" : "−"}
      {Math.abs(value).toFixed(2)}%
    </span>
  );
}

export function SimulatedTag({ label = "Simulated", className }: { label?: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded border border-warning/35 bg-warning/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning", className)}>
      <FlaskConical className="h-3 w-3" aria-hidden />
      {label}
    </span>
  );
}

export function Freshness({
  source,
  fetchedAt,
  stale,
  simulated,
  className,
}: {
  source: string | null;
  fetchedAt: number | null;
  stale?: boolean;
  simulated?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-muted-foreground", className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", stale ? "bg-warning" : "bg-success")} aria-hidden />
      <span>{source ?? "No source"}</span>
      <span aria-hidden>·</span>
      <span>{fetchedAt ? `updated ${timeAgo(fetchedAt)}` : "no quote"}</span>
      {stale ? <span className="text-warning">· stale</span> : null}
      {simulated ? <span className="text-warning">· simulated</span> : null}
    </span>
  );
}

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-8 gap-1.5 px-2 text-xs"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        } catch {
          setCopied(false);
        }
      }}
      aria-label={`${label} to clipboard`}
    >
      {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      {copied ? "Copied" : label}
    </Button>
  );
}

export function SectionHeader({
  title,
  description,
  action,
  eyebrow,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow ? <p className="eyebrow mb-1">{eyebrow}</p> : null}
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {description ? <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Field({
  label,
  hint,
  htmlFor,
  error,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} role="alert" className="mt-1.5 text-xs text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
