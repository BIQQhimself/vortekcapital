import corvexLogo from "@/assets/corvex-logo.jpeg";

export function VortekLogo({ size = "default" }: { size?: "small" | "default" | "large" }) {
  const sizeClasses = {
    small: "w-8 h-8",
    default: "w-12 h-12",
    large: "w-16 h-16"
  };

  return (
    <div className={`${sizeClasses[size]} relative flex items-center justify-center`}>
      <img 
        src={corvexLogo} 
        alt="Corvex Logo" 
        className="w-full h-full object-contain rounded-lg"
      />
    </div>
  );
}
