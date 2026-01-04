import { useState, useEffect } from "react";
import { ArrowDownCircle, ArrowUpCircle, TrendingUp, Gift } from "lucide-react";
import { cn } from "@/lib/utils";

interface FakeTransaction {
  id: number;
  type: 'withdrawal' | 'deposit' | 'return' | 'referral';
  amount: number;
  username: string;
  country: string;
}

const NAMES = [
  "Alex M.", "Sarah K.", "John D.", "Maria L.", "David R.", "Emma W.",
  "Michael B.", "Jennifer H.", "Robert C.", "Lisa T.", "James P.", "Amanda F.",
  "William S.", "Jessica N.", "Daniel A.", "Nicole G.", "Matthew E.", "Ashley O.",
  "Christopher Z.", "Stephanie V.", "Andrew J.", "Megan Q.", "Joshua X.", "Rachel Y.",
  "Kevin U.", "Lauren I.", "Brian M.", "Samantha K.", "Ryan L.", "Michelle D."
];

const COUNTRIES = [
  "🇺🇸 USA", "🇬🇧 UK", "🇨🇦 Canada", "🇦🇺 Australia", "🇩🇪 Germany",
  "🇫🇷 France", "🇯🇵 Japan", "🇸🇬 Singapore", "🇦🇪 UAE", "🇳🇬 Nigeria",
  "🇿🇦 South Africa", "🇧🇷 Brazil", "🇮🇳 India", "🇮🇩 Indonesia", "🇲🇾 Malaysia"
];

const TYPES: FakeTransaction['type'][] = ['withdrawal', 'deposit', 'return', 'referral'];

const generateFakeTransaction = (): FakeTransaction => {
  const type = TYPES[Math.floor(Math.random() * TYPES.length)];
  let amount: number;
  
  switch (type) {
    case 'withdrawal':
      amount = Math.floor(Math.random() * 5000) + 100;
      break;
    case 'deposit':
      amount = Math.floor(Math.random() * 10000) + 50;
      break;
    case 'return':
      amount = Math.floor(Math.random() * 2000) + 20;
      break;
    case 'referral':
      amount = Math.floor(Math.random() * 100) + 9;
      break;
    default:
      amount = 100;
  }

  return {
    id: Date.now(),
    type,
    amount,
    username: NAMES[Math.floor(Math.random() * NAMES.length)],
    country: COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)],
  };
};

const getIcon = (type: FakeTransaction['type']) => {
  switch (type) {
    case 'withdrawal':
      return <ArrowUpCircle className="h-4 w-4 text-green-500" />;
    case 'deposit':
      return <ArrowDownCircle className="h-4 w-4 text-blue-500" />;
    case 'return':
      return <TrendingUp className="h-4 w-4 text-primary" />;
    case 'referral':
      return <Gift className="h-4 w-4 text-purple-500" />;
  }
};

const getTypeLabel = (type: FakeTransaction['type']) => {
  switch (type) {
    case 'withdrawal':
      return 'withdrew';
    case 'deposit':
      return 'deposited';
    case 'return':
      return 'earned returns of';
    case 'referral':
      return 'received referral bonus of';
  }
};

interface FakeTransactionNotificationsProps {
  hidden?: boolean;
}

export function FakeTransactionNotifications({ hidden = false }: FakeTransactionNotificationsProps) {
  const [transactions, setTransactions] = useState<FakeTransaction[]>([]);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    // Generate initial transaction
    setTransactions([generateFakeTransaction()]);

    const interval = setInterval(() => {
      // Fade out
      setVisible(false);
      
      setTimeout(() => {
        // Generate new transaction and fade in
        setTransactions(prev => {
          const newTx = generateFakeTransaction();
          return [newTx, ...prev.slice(0, 2)];
        });
        setVisible(true);
      }, 300);
    }, 7000);

    return () => clearInterval(interval);
  }, []);

  if (transactions.length === 0 || hidden) return null;

  const latestTx = transactions[0];

  return (
    <div className="fixed bottom-28 left-6 z-40 max-w-sm">
      <div
        className={cn(
          "p-4 rounded-lg glass-card border border-border shadow-lg transition-all duration-300",
          visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
        )}
      >
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-full bg-secondary">
            {getIcon(latestTx.type)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-foreground">
              <span className="font-medium">{latestTx.username}</span>
              {' '}{getTypeLabel(latestTx.type)}{' '}
              <span className="font-bold gold-text">${latestTx.amount.toLocaleString()}</span>
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {latestTx.country} • Just now
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}