import { lazy, Suspense, useEffect, useRef, useState } from "react";

const HeroScene = lazy(() => import("./HeroScene"));

export function HeroSceneLazy({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [mount, setMount] = useState(false);

  useEffect(() => {
    if (!ref.current || mount) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setMount(true);
      },
      { rootMargin: "100px" }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [mount]);

  return (
    <div ref={ref} className={className}>
      {mount && (
        <Suspense fallback={<div className="w-full h-full bg-gradient-radial-emerald rounded-2xl animate-pulse" />}>
          <HeroScene />
        </Suspense>
      )}
    </div>
  );
}
