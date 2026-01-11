export function VideoBackground() {
  return (
    <video
      autoPlay
      loop
      muted
      playsInline
      className="fixed inset-0 w-full h-full object-cover opacity-15 pointer-events-none -z-10"
    >
      <source src="/videos/intro-video.mp4" type="video/mp4" />
    </video>
  );
}
