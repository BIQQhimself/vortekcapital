import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

/**
 * Cinematic route transition: gold sliver → emerald curtain → reveal.
 * Auto-plays on pathname change, honors prefers-reduced-motion.
 */
export function RouteTransition() {
  const location = useLocation();
  const [phase, setPhase] = useState<"idle" | "in" | "out">("idle");
  const [key, setKey] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    setKey((k) => k + 1);
    setPhase("in");
    const t1 = setTimeout(() => setPhase("out"), 180);
    const t2 = setTimeout(() => setPhase("idle"), 520);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [location.pathname]);

  if (phase === "idle") return null;

  return (
    <div key={key} className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden">
      <div
        className={
          phase === "in"
            ? "absolute inset-y-0 -left-full w-full bg-gradient-to-r from-transparent via-accent/70 to-transparent animate-[routeSweep_180ms_ease-out_forwards]"
            : "absolute inset-0 bg-gradient-emerald animate-[routeCurtain_340ms_ease-in-out_forwards]"
        }
      />
    </div>
  );
}
