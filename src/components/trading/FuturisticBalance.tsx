import { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';

interface FuturisticBalanceProps {
  balance: number;
  className?: string;
}

export function FuturisticBalance({ balance, className = '' }: FuturisticBalanceProps) {
  const [displayBalance, setDisplayBalance] = useState(balance);
  const [isAnimating, setIsAnimating] = useState(false);

  // Animate balance changes with digital counting effect
  useEffect(() => {
    if (balance !== displayBalance) {
      setIsAnimating(true);
      const diff = balance - displayBalance;
      const steps = 20;
      const stepValue = diff / steps;
      let current = displayBalance;
      let step = 0;

      const interval = setInterval(() => {
        step++;
        current += stepValue;
        setDisplayBalance(step === steps ? balance : current);
        
        if (step >= steps) {
          clearInterval(interval);
          setIsAnimating(false);
        }
      }, 30);

      return () => clearInterval(interval);
    }
  }, [balance, displayBalance]);

  const formatDigit = (digit: string, index: number) => (
    <span 
      key={index} 
      className={`inline-block transition-all duration-100 ${
        isAnimating ? 'animate-pulse' : ''
      }`}
      style={{ 
        textShadow: '0 0 10px hsl(var(--primary)), 0 0 20px hsl(var(--primary) / 0.5)',
        animationDelay: `${index * 50}ms`
      }}
    >
      {digit}
    </span>
  );

  const formattedBalance = displayBalance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  return (
    <div className={`relative ${className}`}>
      {/* Holographic background */}
      <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 rounded-xl blur-xl" />
      
      {/* Main container */}
      <div className="relative px-4 py-2 rounded-xl bg-background/60 backdrop-blur-md border border-primary/30 overflow-hidden">
        {/* Scanline effect */}
        <div 
          className="absolute inset-0 pointer-events-none opacity-20"
          style={{
            backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, hsl(var(--primary) / 0.1) 2px, hsl(var(--primary) / 0.1) 4px)'
          }}
        />
        
        {/* Shimmer effect */}
        <div 
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'linear-gradient(90deg, transparent, hsl(var(--primary) / 0.1) 50%, transparent)',
            animation: 'shimmer 3s ease-in-out infinite'
          }}
        />

        {/* Content */}
        <div className="relative flex items-center gap-2">
          <div className="relative">
            <Wallet className="h-5 w-5 text-primary" />
            <div className="absolute inset-0 bg-primary/50 blur-md animate-pulse" />
          </div>
          
          <div className="font-mono font-bold text-lg tracking-wider">
            <span className="text-primary/70">$</span>
            <span className="text-primary">
              {formattedBalance.split('').map((char, i) => formatDigit(char, i))}
            </span>
          </div>
        </div>

        {/* Corner accents */}
        <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-primary/50" />
        <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-primary/50" />
        <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-primary/50" />
        <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-primary/50" />
      </div>
    </div>
  );
}
