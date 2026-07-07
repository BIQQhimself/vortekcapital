import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface DigitRollProps {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  duration?: number;
  className?: string;
  /** flash a green/red tint when value changes */
  flash?: boolean;
}

/**
 * Smoothly interpolates from previous value to current — feels like a live tape.
 * Optionally flashes emerald/rose on change direction.
 */
export function DigitRoll({
  value,
  prefix = "",
  suffix = "",
  decimals = 2,
  duration = 700,
  className,
  flash = false,
}: DigitRollProps) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  const [dir, setDir] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    if (from === to) return;
    setDir(to > from ? "up" : "down");
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (to - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else {
        prevRef.current = to;
        if (flash) setTimeout(() => setDir(null), 500);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, flash]);

  const flashClass =
    flash && dir === "up"
      ? "text-success transition-colors"
      : flash && dir === "down"
      ? "text-destructive transition-colors"
      : "transition-colors";

  return (
    <span className={cn("num tabular-nums", flashClass, className)}>
      {prefix}
      {display.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
}
