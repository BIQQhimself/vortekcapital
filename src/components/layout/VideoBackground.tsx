import dashboardBg from "@/assets/dashboard-bg.jfif";

export function VideoBackground() {
  return (
    <>
      <div
        className="fixed inset-0 w-full h-full bg-cover bg-center bg-no-repeat opacity-40 pointer-events-none -z-10"
        style={{ backgroundImage: `url(${dashboardBg})` }}
      />
      <div className="fixed inset-0 w-full h-full pointer-events-none -z-10 bg-gradient-to-br from-primary/30 via-accent/20 to-secondary/40" />
    </>
  );
}
