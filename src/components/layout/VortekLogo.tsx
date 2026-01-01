import { Zap } from "lucide-react";

export function VortekLogo({ size = "default" }: { size?: "small" | "default" | "large" }) {
  const sizeClasses = {
    small: "w-8 h-8",
    default: "w-12 h-12",
    large: "w-16 h-16"
  };

  const iconSizes = {
    small: "h-5 w-5",
    default: "h-7 w-7",
    large: "h-9 w-9"
  };

  return (
    <div className={`${sizeClasses[size]} relative flex items-center justify-center`}>
      {/* Outer glow ring */}
      <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-primary via-yellow-400 to-orange-500 animate-pulse opacity-60" />
      
      {/* Lightning bolt container */}
      <div className="absolute inset-0.5 rounded-xl bg-card flex items-center justify-center overflow-hidden">
        {/* Animated background electricity */}
        <div className="absolute inset-0 opacity-30">
          <div className="absolute top-0 left-1/4 w-px h-full bg-gradient-to-b from-transparent via-primary to-transparent animate-lightning-1" />
          <div className="absolute top-0 left-1/2 w-px h-full bg-gradient-to-b from-transparent via-yellow-400 to-transparent animate-lightning-2" />
          <div className="absolute top-0 left-3/4 w-px h-full bg-gradient-to-b from-transparent via-primary to-transparent animate-lightning-3" />
        </div>
        
        {/* Main lightning bolt */}
        <Zap className={`${iconSizes[size]} text-primary fill-primary drop-shadow-[0_0_10px_rgba(234,179,8,0.8)] animate-voltage`} />
        
        {/* Spark effects */}
        <div className="absolute top-1 right-1 w-1 h-1 bg-yellow-300 rounded-full animate-spark-1" />
        <div className="absolute bottom-2 left-1 w-0.5 h-0.5 bg-primary rounded-full animate-spark-2" />
        <div className="absolute top-1/2 right-2 w-0.5 h-0.5 bg-yellow-400 rounded-full animate-spark-3" />
      </div>
    </div>
  );
}
