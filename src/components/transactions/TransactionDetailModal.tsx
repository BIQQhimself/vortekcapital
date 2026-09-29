import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { Copy, CheckCircle, Printer, Share2 } from "lucide-react";
import { ReceiptLink } from "@/components/transactions/ReceiptViewer";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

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

const DEBIT = ["withdrawal", "investment", "trade"];
const formatType = (type: string) => type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const money = (n: number) =>
  Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const STATUS: Record<string, { label: string; cls: string }> = {
  approved: { label: "Completed", cls: "text-success" },
  pending: { label: "Processing", cls: "text-accent" },
  rejected: { label: "Declined", cls: "text-destructive" },
};

function CopyableText({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast({ title: "Copied", description: `${label} copied to clipboard` });
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={copy} className="flex items-center gap-1.5 font-mono text-xs text-foreground truncate max-w-[180px] hover:text-accent transition-colors">
      <span className="truncate">{text}</span>
      {copied ? <CheckCircle className="h-3 w-3 text-success shrink-0" /> : <Copy className="h-3 w-3 text-muted-foreground shrink-0 print:hidden" />}
    </button>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-foreground text-right">{children}</span>
    </div>
  );
}

export function TransactionDetailModal({ transaction, open, onOpenChange }: TransactionDetailModalProps) {
  const { profile, user } = useAuth();
  const { toast } = useToast();
  if (!transaction) return null;

  const tx = transaction;
  const debit = DEBIT.includes(tx.type);
  const status = STATUS[tx.status] ?? { label: tx.status, cls: "text-muted-foreground" };
  const receiptNo = `VTK-${tx.id.replace(/-/g, "").slice(0, 10).toUpperCase()}`;
  const date = new Date(tx.created_at);

  const share = async () => {
    const text = `Vortek receipt ${receiptNo}\n${formatType(tx.type)} · $${money(tx.amount)} · ${status.label}\n${format(date, "PPpp")}`;
    try {
      if (navigator.share) await navigator.share({ title: `Receipt ${receiptNo}`, text });
      else {
        await navigator.clipboard.writeText(text);
        toast({ title: "Receipt copied", description: "Summary copied to clipboard" });
      }
    } catch { /* cancelled */ }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px] p-0 overflow-hidden border-border/60 bg-card max-h-[92vh] overflow-y-auto">
        <DialogTitle className="sr-only">Receipt {receiptNo}</DialogTitle>
        <div className="receipt-print">
          {/* Header */}
          <div className="px-7 pt-8 pb-6 text-center">
            <div className="mx-auto h-11 w-11 rounded-2xl bg-gradient-gold flex items-center justify-center font-display font-bold text-accent-foreground text-lg shadow-lg">
              V
            </div>
            <p className="mt-4 text-[11px] uppercase tracking-[0.25em] text-muted-foreground">Vortek · Receipt</p>
            <p className={`mt-6 font-display text-4xl font-semibold tracking-tight tabular-nums ${debit ? "text-foreground" : "text-success"}`}>
              {debit ? "−" : "+"}${money(tx.amount)}
            </p>
            <p className="mt-2 text-sm text-foreground font-medium">{formatType(tx.type)}</p>
            <p className={`mt-1 text-xs font-medium ${status.cls}`}>● {status.label}</p>
          </div>

          <div className="mx-7 border-t border-dashed border-border" />

          {/* Billed to */}
          <div className="px-7 py-4">
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-1">Account</p>
            <p className="text-sm text-foreground font-medium">{profile?.full_name || "Vortek client"}</p>
            <p className="text-xs text-muted-foreground">{profile?.email || user?.email}</p>
          </div>

          <div className="mx-7 border-t border-border/60" />

          {/* Details */}
          <div className="px-7 py-2 divide-y divide-border/40">
            <Row label="Receipt No.">
              <span className="font-mono text-xs tabular-nums">{receiptNo}</span>
            </Row>
            <Row label="Date">{format(date, "MMM d, yyyy")}</Row>
            <Row label="Time">{format(date, "h:mm a")}</Row>
            {tx.network && <Row label="Network">{tx.network.toUpperCase()}</Row>}
            {tx.wallet_address && (
              <Row label="Wallet"><CopyableText text={tx.wallet_address} label="Wallet address" /></Row>
            )}
            {tx.reference_id && (
              <Row label="Reference"><CopyableText text={tx.reference_id} label="Reference" /></Row>
            )}
            <Row label="Transaction ID"><CopyableText text={tx.id} label="Transaction ID" /></Row>
            {tx.receipt_url && (
              <Row label="Payment proof"><ReceiptLink receiptRef={tx.receipt_url} /></Row>
            )}
          </div>

          <div className="mx-7 border-t border-border/60" />

          {/* Totals */}
          <div className="px-7 py-4 space-y-1.5">
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Subtotal</span><span className="tabular-nums">${money(tx.amount)}</span>
            </div>
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Network fee</span><span className="tabular-nums">$0.00</span>
            </div>
            <div className="flex justify-between pt-2 text-base font-semibold text-foreground">
              <span>Total</span><span className="tabular-nums">${money(tx.amount)}</span>
            </div>
          </div>

          {tx.rejection_reason && (
            <div className="mx-7 mb-4 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {tx.rejection_reason}
            </div>
          )}
          {tx.admin_note && (
            <div className="mx-7 mb-4 rounded-xl bg-secondary/60 px-4 py-3 text-xs text-muted-foreground">
              {tx.admin_note}
            </div>
          )}

          <p className="px-7 pb-6 text-center text-[11px] leading-relaxed text-muted-foreground">
            Keep this receipt for your records. For questions, open Support chat inside your Vortek dashboard.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 px-7 pb-7 print:hidden">
          <Button variant="outline" onClick={share} className="rounded-full">
            <Share2 className="h-4 w-4 mr-2" /> Share
          </Button>
          <Button onClick={() => window.print()} className="rounded-full bg-gradient-gold text-accent-foreground">
            <Printer className="h-4 w-4 mr-2" /> Save PDF
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
