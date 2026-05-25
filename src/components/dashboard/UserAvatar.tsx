import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck } from "lucide-react";

function dicebearUrl(seed: string) {
  // Human-style avatar (no API key, deterministic by user name)
  const s = encodeURIComponent(seed || "Investor");
  return `https://api.dicebear.com/9.x/avataaars/svg?seed=${s}&backgroundType=gradientLinear&backgroundColor=064e3b,0d7a5f&radius=50`;
}

export function UserAvatarBlock() {
  const { profile, user, isAdmin } = useAuth();
  const name = profile?.full_name || user?.email?.split("@")[0] || "Investor";
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="relative">
        <Avatar className="h-16 w-16 ring-2 ring-accent/40 shadow-gold">
          <AvatarImage src={dicebearUrl(name)} alt={`${name} avatar`} />
          <AvatarFallback className="bg-gradient-emerald text-accent font-display font-bold">
            {initials}
          </AvatarFallback>
        </Avatar>
        <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-success ring-2 ring-background" />
      </div>
      <div className="leading-tight">
        <p className="font-display font-bold text-foreground text-sm md:text-base truncate max-w-[180px]">
          {name}
        </p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
            Verified account
          </span>
          {isAdmin && (
            <Badge variant="outline" className="text-[9px] px-1 py-0 border-accent/40 text-accent gap-0.5">
              <ShieldCheck className="h-2.5 w-2.5" /> Admin
            </Badge>
          )}
        </div>
      </div>
    </div>
  );
}
