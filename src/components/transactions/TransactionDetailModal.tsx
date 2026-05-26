import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ArrowDownCircle, ArrowUpCircle, TrendingUp, Gift, RefreshCw, Copy, CheckCircle } from "lucide-react";
import { ReceiptLink } from "@/components/transactions/ReceiptViewer";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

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

interface TransactionDetailModalProps {
  transaction: Transaction | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const getTransactionIcon = (type: string) => {
  switch (type) {
    case 'deposit': return <ArrowDownCircle className="h-8 w-8 text-green-500" />;
    case 'withdrawal': return <ArrowUpCircle className="h-8 w-8 text-red-500" />;
    case 'investment': return <TrendingUp className="h-8 w-8 text-primary" />;
    case 'return': return <Gift className="h-8 w-8 text-primary" />;
    case 'refund': return <RefreshCw className="h-8 w-8 text-blue-500" />;
    case 'referral_bonus': case 'referral_commission': return <Gift className="h-8 w-8 text-purple-500" />;
    default: return <ArrowDownCircle className="h-8 w-8 text-muted-foreground" />;
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'approved': return 'bg-green-500/20 text-green-500 border-green-500/30';
    case 'pending': return 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30';
    case 'rejected': return 'bg-red-500/20 text-red-500 border-red-500/30';
    default: return 'bg-muted text-muted-foreground';
  }
};

const formatType = (type: string) => type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

function CopyableText({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast({ title: "Copied!", description: `${label} copied to clipboard` });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button onClick={copy} className="flex items-center gap-1 text-foreground font-mono text-xs truncate max-w-[200px] hover:text-primary transition-colors group">
      <span className="truncate">{text}</span>
      {copied ? <CheckCircle className="h-3 w-3 text-green-500 shrink-0" /> : <Copy className="h-3 w-3 opacity-0 group-hover:opacity-100 shrink-0 transition-opacity" />}
    </button>
  );
}

export function TransactionDetailModal({ transaction, open, onOpenChange }: TransactionDetailModalProps) {
  if (!transaction) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Transaction Details</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          <div className="flex flex-col items-center text-center py-4">
            {getTransactionIcon(transaction.type)}
            <h3 className="text-3xl font-bold gold-text mt-4">
              {transaction.type === 'withdrawal' || transaction.type === 'investment' ? '-' : '+'}
              ${transaction.amount.toLocaleString()}
            </h3>
            <p className="text-muted-foreground capitalize mt-1">{formatType(transaction.type)}</p>
            <Badge className={`mt-3 ${getStatusColor(transaction.status)}`}>
              {transaction.status.charAt(0).toUpperCase() + transaction.status.slice(1)}
            </Badge>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Transaction ID</span>
              <CopyableText text={transaction.id} label="Transaction ID" />
            </div>
            
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Date</span>
              <span className="text-foreground">{format(new Date(transaction.created_at), 'MMM dd, yyyy HH:mm')}</span>
            </div>

            {transaction.network && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Network</span>
                <span className="text-foreground">{transaction.network}</span>
              </div>
            )}

            {transaction.wallet_address && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Wallet Address</span>
                <CopyableText text={transaction.wallet_address} label="Wallet address" />
              </div>
            )}

            {transaction.reference_id && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Reference ID</span>
                <CopyableText text={transaction.reference_id} label="Reference ID" />
              </div>
            )}

            {transaction.receipt_url && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Receipt</span>
                <a href={transaction.receipt_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">View Receipt</a>
              </div>
            )}

            {transaction.rejection_reason && (
              <div className="mt-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                <p className="text-sm text-red-500 font-medium">Rejection Reason:</p>
                <p className="text-sm text-red-400 mt-1">{transaction.rejection_reason}</p>
              </div>
            )}

            {transaction.admin_note && (
              <div className="mt-4 p-3 rounded-lg bg-muted/50 border border-border">
                <p className="text-sm text-muted-foreground font-medium">System Note:</p>
                <p className="text-sm text-foreground mt-1">{transaction.admin_note}</p>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
