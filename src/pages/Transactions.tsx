import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { TransactionDetailModal } from "@/components/transactions/TransactionDetailModal";
import { Web3TransactionHistory } from "@/components/transactions/Web3TransactionHistory";
import { format } from "date-fns";
import { ArrowDownCircle, ArrowUpCircle, TrendingUp, Gift, RefreshCw, History } from "lucide-react";

interface Transaction {
  id: string;
  type: string;
  amount: number;
  status: string;
  created_at: string;
  network?: string;
  wallet_address?: string;
  receipt_url?: string;
  rejection_reason?: string;
  admin_note?: string;
  reference_id?: string;
}

const getTransactionIcon = (type: string) => {
  switch (type) {
    case 'deposit':
      return <ArrowDownCircle className="h-5 w-5 text-green-500" />;
    case 'withdrawal':
      return <ArrowUpCircle className="h-5 w-5 text-red-500" />;
    case 'investment':
      return <TrendingUp className="h-5 w-5 text-primary" />;
    case 'return':
      return <Gift className="h-5 w-5 text-primary" />;
    case 'refund':
      return <RefreshCw className="h-5 w-5 text-blue-500" />;
    case 'trade':
      return <TrendingUp className="h-5 w-5 text-cyan-500" />;
    case 'trade_profit':
      return <Gift className="h-5 w-5 text-emerald-500" />;
    case 'referral_bonus':
    case 'referral_commission':
      return <Gift className="h-5 w-5 text-purple-500" />;
    default:
      return <ArrowDownCircle className="h-5 w-5 text-muted-foreground" />;
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'approved':
      return 'bg-green-500/20 text-green-500 border-green-500/30';
    case 'pending':
      return 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30';
    case 'rejected':
      return 'bg-red-500/20 text-red-500 border-red-500/30';
    default:
      return 'bg-muted text-muted-foreground';
  }
};

const formatType = (type: string) => {
  return type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
};

export default function Transactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    fetchTransactions();
    const ch = supabase
      .channel(`tx-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions', filter: `user_id=eq.${user.id}` }, () => fetchTransactions())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  const fetchTransactions = async () => {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', user?.id)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setTransactions(data);
    }
    setLoading(false);
  };

  const handleTransactionClick = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setModalOpen(true);
  };

  const filterTransactions = (type?: string) => {
    if (!type) return transactions;
    return transactions.filter(t => t.type === type);
  };

  const TransactionList = ({ items }: { items: Transaction[] }) => (
    <div className="space-y-3">
      {items.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <History className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p>No transactions found</p>
        </div>
      ) : (
        items.map((tx) => (
          <div
            key={tx.id}
            onClick={() => handleTransactionClick(tx)}
            className="flex items-center justify-between p-4 rounded-lg bg-secondary/50 border border-border hover:bg-secondary cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-4">
              {getTransactionIcon(tx.type)}
              <div>
                <p className="font-medium text-foreground">{formatType(tx.type)}</p>
                <p className="text-sm text-muted-foreground">
                  {format(new Date(tx.created_at), 'MMM dd, yyyy HH:mm')}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className={`font-bold ${tx.type === 'withdrawal' || tx.type === 'investment' || tx.type === 'trade' ? 'text-red-500' : 'text-green-500'}`}>
                {tx.type === 'withdrawal' || tx.type === 'investment' || tx.type === 'trade' ? '-' : '+'}${tx.amount.toLocaleString()}
              </p>
              <Badge className={`${getStatusColor(tx.status)} text-xs`}>
                {tx.status}
              </Badge>
            </div>
          </div>
        ))
      )}
    </div>
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-black text-foreground">Transaction History</h1>
          <p className="text-muted-foreground mt-1">Tap any transaction to view, share or save its receipt</p>
        </div>

        {/* Web3 Wallet Deposits Section */}
        <Web3TransactionHistory />

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-foreground flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              All Transactions
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
              </div>
            ) : (
              <Tabs defaultValue="all" className="w-full">
                <TabsList className="grid w-full grid-cols-4 mb-6">
                  <TabsTrigger value="all">All</TabsTrigger>
                  <TabsTrigger value="deposits">Deposits</TabsTrigger>
                  <TabsTrigger value="withdrawals">Withdrawals</TabsTrigger>
                  <TabsTrigger value="investments">Investments</TabsTrigger>
                </TabsList>
                <TabsContent value="all">
                  <TransactionList items={transactions} />
                </TabsContent>
                <TabsContent value="deposits">
                  <TransactionList items={filterTransactions('deposit')} />
                </TabsContent>
                <TabsContent value="withdrawals">
                  <TransactionList items={filterTransactions('withdrawal')} />
                </TabsContent>
                <TabsContent value="investments">
                  <TransactionList items={transactions.filter(t => t.type === 'investment' || t.type === 'return')} />
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>

        <TransactionDetailModal
          transaction={selectedTransaction}
          open={modalOpen}
          onOpenChange={setModalOpen}
        />
      </div>
    </DashboardLayout>
  );
}
