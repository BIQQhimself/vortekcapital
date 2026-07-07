import { memo } from "react";

/**
 * Ambient aurora backdrop — layered radial gradients that drift slowly.
 * CSS-only, no JS animation cost. Fixed, behind everything, non-interactive.
 */
export const AuroraBackdrop = memo(function AuroraBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Deep base wash */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,hsl(160_50%_10%/0.9),hsl(160_28%_5%)_60%)]" />

      {/* Drifting aurora blobs */}
      <div className="absolute -top-1/3 -left-1/4 w-[80vw] h-[80vw] rounded-full bg-primary/25 blur-[160px] animate-aurora-a" />
      <div className="absolute top-1/4 -right-1/4 w-[70vw] h-[70vw] rounded-full bg-accent/20 blur-[180px] animate-aurora-b" />
      <div className="absolute -bottom-1/3 left-1/4 w-[60vw] h-[60vw] rounded-full bg-primary-glow/15 blur-[140px] animate-aurora-c" />

      {/* Fine grid for depth */}
      <div
        className="absolute inset-0 opacity-[0.035] mix-blend-screen"
        style={{
          backgroundImage:
            "linear-gradient(hsl(var(--accent)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--accent)) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          maskImage: "radial-gradient(ellipse at center, black 40%, transparent 80%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, black 40%, transparent 80%)",
        }}
      />
    </div>
  );
});
