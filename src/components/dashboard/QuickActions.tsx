import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowDownCircle, Wallet, TrendingUp, CandlestickChart } from "lucide-react";

// Custom candlestick icon for binary trading
const BinaryTradingIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    {/* Green candle */}
    <rect x="3" y="8" width="4" height="8" fill="currentColor" className="text-success" rx="0.5" />
    <line x1="5" y1="5" x2="5" y2="8" stroke="currentColor" className="text-success" strokeWidth="1.5" />
    <line x1="5" y1="16" x2="5" y2="19" stroke="currentColor" className="text-success" strokeWidth="1.5" />
    
    {/* Red candle */}
    <rect x="10" y="6" width="4" height="10" fill="currentColor" className="text-destructive" rx="0.5" />
    <line x1="12" y1="3" x2="12" y2="6" stroke="currentColor" className="text-destructive" strokeWidth="1.5" />
    <line x1="12" y1="16" x2="12" y2="20" stroke="currentColor" className="text-destructive" strokeWidth="1.5" />
    
    {/* Green candle */}
    <rect x="17" y="10" width="4" height="6" fill="currentColor" className="text-success" rx="0.5" />
    <line x1="19" y1="7" x2="19" y2="10" stroke="currentColor" className="text-success" strokeWidth="1.5" />
    <line x1="19" y1="16" x2="19" y2="18" stroke="currentColor" className="text-success" strokeWidth="1.5" />
  </svg>
);

const actions = [
  {
    title: "Deposit",
    description: "Fund your account",
    icon: ArrowDownCircle,
    href: "/deposit",
    color: "text-success",
    bgColor: "bg-success/10",
    bounceDelay: "animate-icon-bounce",
  },
  {
    title: "Withdrawal",
    description: "Withdraw funds",
    icon: Wallet,
    href: "/withdrawal",
    color: "text-warning",
    bgColor: "bg-warning/10",
    bounceDelay: "animate-icon-bounce-delay-1",
  },
  {
    title: "Binary Trading",
    description: "Trade options",
    icon: BinaryTradingIcon,
    href: "/binary-trading",
    color: "text-cyan-400",
    bgColor: "bg-gradient-to-br from-success/20 to-destructive/20",
    bounceDelay: "animate-icon-bounce-delay-2",
    isCustomIcon: true,
  },
  {
    title: "Investment Plans",
    description: "Browse plans",
    icon: TrendingUp,
    href: "/investment-plans",
    color: "text-primary",
    bgColor: "bg-primary/10",
    bounceDelay: "animate-icon-bounce-delay-3",
  },
];

export function QuickActions() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {actions.map((action) => (
        <Link key={action.title} to={action.href}>
          <Card className={`bg-background/40 backdrop-blur-md border-border/50 card-hover cursor-pointer h-full group transition-all duration-300 hover:scale-105 hover:shadow-xl hover:shadow-primary/10 ${
            action.title === 'Binary Trading' ? 'border-cyan-500/30 hover:border-cyan-500/50' : ''
          }`}>
            <CardContent className="p-4 md:p-6 flex flex-col items-center text-center">
              <div className={`${action.bgColor} p-3 rounded-xl mb-3 transition-all duration-300 group-hover:scale-110 group-hover:rotate-3`}>
                {(action as any).isCustomIcon ? (
                  <action.icon className={`h-6 w-6 md:h-8 md:w-8 ${action.bounceDelay}`} />
                ) : (
                  <action.icon className={`h-6 w-6 md:h-8 md:w-8 ${action.color} ${action.bounceDelay} transition-transform duration-300 group-hover:scale-110`} />
                )}
              </div>
              <h3 className="font-semibold text-foreground text-sm md:text-base">
                {action.title}
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                {action.description}
              </p>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
