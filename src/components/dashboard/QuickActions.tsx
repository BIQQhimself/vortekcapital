import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowDownCircle, Wallet, TrendingUp, CandlestickChart } from "lucide-react";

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
    title: "Investment Plans",
    description: "Browse plans",
    icon: TrendingUp,
    href: "/investment-plans",
    color: "text-primary",
    bgColor: "bg-primary/10",
    bounceDelay: "animate-icon-bounce-delay-2",
  },
  {
    title: "Active Investments",
    description: "Track progress",
    icon: CandlestickChart,
    href: "/active-investments",
    color: "text-blue-400",
    bgColor: "bg-blue-400/10",
    bounceDelay: "animate-icon-bounce-delay-3",
  },
];

export function QuickActions() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {actions.map((action) => (
        <Link key={action.title} to={action.href}>
          <Card className="card-hover cursor-pointer h-full group transition-all duration-300 hover:scale-105 hover:shadow-xl hover:shadow-primary/10">
            <CardContent className="p-4 md:p-6 flex flex-col items-center text-center">
              <div className={`${action.bgColor} p-3 rounded-xl mb-3 transition-all duration-300 group-hover:scale-110 group-hover:rotate-3`}>
                <action.icon className={`h-6 w-6 md:h-8 md:w-8 ${action.color} ${action.bounceDelay} transition-transform duration-300 group-hover:scale-110`} />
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
