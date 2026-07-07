import { cn } from "@/lib/utils";

interface LivePulseProps {
  label?: string;
  className?: string;
  tone?: "accent" | "success" | "primary";
}

/**
 * Breathing pulse dot with optional LIVE label. Signals real-time data.
 */
export function LivePulse({ label = "LIVE", className, tone = "success" }: LivePulseProps) {
  const color =
    tone === "success" ? "bg-success" : tone === "accent" ? "bg-accent" : "bg-primary-glow";
  const ring =
    tone === "success"
      ? "bg-success/40"
      : tone === "accent"
      ? "bg-accent/40"
      : "bg-primary-glow/40";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-foreground/80",
        className,
      )}
    >
      <span className="relative flex h-2 w-2">
        <span className={cn("absolute inset-0 rounded-full animate-ping", ring)} />
        <span className={cn("relative inline-flex h-2 w-2 rounded-full", color)} />
      </span>
      {label}
    </span>
  );
}
