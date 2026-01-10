import { useState, useEffect } from 'react';

interface IntroSplashProps {
  onComplete: () => void;
}

export function IntroSplash({ onComplete }: IntroSplashProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [isFading, setIsFading] = useState(false);

  useEffect(() => {
    // Check if user has already seen the intro
    const hasSeenIntro = sessionStorage.getItem('vortek-intro-seen');
    if (hasSeenIntro) {
      setIsVisible(false);
      onComplete();
      return;
    }

    // Show video for 7 seconds
    const timer = setTimeout(() => {
      setIsFading(true);
      setTimeout(() => {
        setIsVisible(false);
        sessionStorage.setItem('vortek-intro-seen', 'true');
        onComplete();
      }, 500);
    }, 7000);

    return () => clearTimeout(timer);
  }, [onComplete]);

  if (!isVisible) return null;

  return (
    <div 
      className={`fixed inset-0 z-[9999] bg-black flex items-center justify-center transition-opacity duration-500 ${
        isFading ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <video
        autoPlay
        muted
        playsInline
        className="w-full h-full object-cover"
        onEnded={() => {
          setIsFading(true);
          setTimeout(() => {
            setIsVisible(false);
            sessionStorage.setItem('vortek-intro-seen', 'true');
            onComplete();
          }, 500);
        }}
      >
        <source src="/videos/intro-video.mp4" type="video/mp4" />
      </video>
      
      {/* Skip button */}
      <button
        onClick={() => {
          setIsFading(true);
          setTimeout(() => {
            setIsVisible(false);
            sessionStorage.setItem('vortek-intro-seen', 'true');
            onComplete();
          }, 300);
        }}
        className="absolute bottom-8 right-8 px-6 py-2 bg-white/10 backdrop-blur-sm text-white rounded-full text-sm font-medium hover:bg-white/20 transition-colors border border-white/20"
      >
        Skip
      </button>
    </div>
  );
}
