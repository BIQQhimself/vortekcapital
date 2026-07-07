import { useRef, type ReactNode, type MouseEvent } from "react";
import { cn } from "@/lib/utils";

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  /** Spotlight tint. Default = gold accent. */
  color?: string;
  as?: "div" | "section" | "article";
}

/**
 * Wraps children with a cursor-tracked radial spotlight. The signature "aura" moment.
 * The card underneath keeps its own background — this adds a hover-only glow layer.
 */
export function SpotlightCard({
  children,
  className,
  color = "hsl(44 70% 60% / 0.18)",
  as: Tag = "div",
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  return (
    <Tag
      ref={ref as never}
      onMouseMove={handleMove}
      className={cn("group relative isolate overflow-hidden", className)}
      style={{ ["--spot" as never]: color }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(400px circle at var(--mx, 50%) var(--my, 50%), var(--spot), transparent 60%)",
        }}
      />
      {children}
    </Tag>
  );
}
