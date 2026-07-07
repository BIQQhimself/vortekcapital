import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One-shot gold shimmer sweep across text. Applies to any inline content.
 */
export function ShimmerText({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-block bg-clip-text text-transparent",
        "bg-[linear-gradient(110deg,hsl(44_60%_56%)_0%,hsl(44_90%_82%)_45%,hsl(44_60%_56%)_55%,hsl(44_90%_82%)_100%)]",
        "bg-[length:200%_100%] animate-shimmer-text",
        className,
      )}
    >
      {children}
    </span>
  );
}
