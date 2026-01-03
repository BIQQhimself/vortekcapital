import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { ArrowDownCircle, ArrowUpCircle, TrendingUp, DollarSign, RefreshCcw, Eye, Wallet, Globe, Calendar, FileText, AlertCircle } from "lucide-react";

interface Transaction {
  id: string;
  type: string;
  amount: number;
  status: string;
  created_at: string;
  updated_at?: string;
  network?: string;
  wallet_address?: string;
  receipt_url?: string;
  rejection_reason?: string;
  admin_note?: string;
  reference_id?: string;
  profiles?: {
    full_name?: string;
    email: string;
  };
}

interface AdminTransactionDetailModalProps {
  transaction: Transaction | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AdminTransactionDetailModal({ transaction, open, onOpenChange }: AdminTransactionDetailModalProps) {
  if (!transaction) return null;

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case 'deposit': return <ArrowDownCircle className="h-6 w-6 text-green-500" />;
      case 'withdrawal': return <ArrowUpCircle className="h-6 w-6 text-red-500" />;
      case 'investment': return <TrendingUp className="h-6 w-6 text-blue-500" />;
      case 'investment_return': return <TrendingUp className="h-6 w-6 text-primary" />;
      case 'referral_bonus': return <DollarSign className="h-6 w-6 text-green-500" />;
      case 'refund': return <RefreshCcw className="h-6 w-6 text-yellow-500" />;
      default: return <DollarSign className="h-6 w-6 text-muted-foreground" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved': return 'bg-green-500/20 text-green-500 border-green-500/30';
      case 'rejected': return 'bg-red-500/20 text-red-500 border-red-500/30';
      case 'pending': return 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const formatType = (type: string) => {
    return type.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${
              transaction.type === 'deposit' ? 'bg-green-500/20' :
              transaction.type === 'withdrawal' ? 'bg-red-500/20' :
              transaction.type === 'investment_return' ? 'bg-primary/20' :
              'bg-muted'
            }`}>
              {getTransactionIcon(transaction.type)}
            </div>
            <div>
              <span className="text-foreground">{formatType(transaction.type)}</span>
              <Badge className={`ml-2 ${getStatusColor(transaction.status)}`}>
                {transaction.status.toUpperCase()}
              </Badge>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Amount & User */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-secondary">
              <p className="text-sm text-muted-foreground">Amount</p>
              <p className={`text-2xl font-bold ${
                transaction.type === 'withdrawal' || transaction.type === 'investment' 
                  ? 'text-red-400' : 'text-green-400'
              }`}>
                {transaction.type === 'withdrawal' || transaction.type === 'investment' ? '-' : '+'}
                ${transaction.amount.toLocaleString()}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-secondary">
              <p className="text-sm text-muted-foreground">User</p>
              <p className="font-medium text-foreground">{transaction.profiles?.full_name || 'N/A'}</p>
              <p className="text-sm text-muted-foreground">{transaction.profiles?.email}</p>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid gap-3">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
              <Calendar className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Created</p>
                <p className="text-sm text-foreground">
                  {format(new Date(transaction.created_at), 'MMMM dd, yyyy HH:mm:ss')}
                </p>
              </div>
            </div>

            {transaction.updated_at && transaction.updated_at !== transaction.created_at && (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                <Calendar className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Updated</p>
                  <p className="text-sm text-foreground">
                    {format(new Date(transaction.updated_at), 'MMMM dd, yyyy HH:mm:ss')}
                  </p>
                </div>
              </div>
            )}

            {transaction.network && (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                <Globe className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Network</p>
                  <p className="text-sm text-foreground uppercase">{transaction.network}</p>
                </div>
              </div>
            )}

            {transaction.wallet_address && (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                <Wallet className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Wallet Address</p>
                  <p className="text-sm text-foreground font-mono break-all">{transaction.wallet_address}</p>
                </div>
              </div>
            )}

            {transaction.reference_id && (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                <FileText className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Reference ID</p>
                  <p className="text-sm text-foreground font-mono">{transaction.reference_id}</p>
                </div>
              </div>
            )}
          </div>

          {/* Receipt */}
          {transaction.receipt_url && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground flex items-center gap-2">
                <Eye className="h-4 w-4" /> Receipt
              </p>
              <a href={transaction.receipt_url} target="_blank" rel="noopener noreferrer">
                <img 
                  src={transaction.receipt_url} 
                  alt="Transaction Receipt" 
                  className="w-full max-h-64 object-contain rounded-lg border border-border hover:opacity-90 transition-opacity cursor-pointer"
                />
              </a>
            </div>
          )}

          {/* Rejection Reason */}
          {transaction.rejection_reason && (
            <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-red-500">Rejection Reason</p>
                  <p className="text-sm text-muted-foreground mt-1">{transaction.rejection_reason}</p>
                </div>
              </div>
            </div>
          )}

          {/* System Note */}
          {transaction.admin_note && (
            <div className="p-4 rounded-lg bg-secondary border border-border">
              <p className="text-sm font-medium text-foreground">System Note</p>
              <p className="text-sm text-muted-foreground mt-1">{transaction.admin_note}</p>
            </div>
          )}

          {/* Transaction ID */}
          <div className="pt-4 border-t border-border">
            <p className="text-xs text-muted-foreground">Transaction ID</p>
            <p className="text-xs font-mono text-muted-foreground">{transaction.id}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
