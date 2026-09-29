import { TransactionDetailModal } from "@/components/transactions/TransactionDetailModal";
import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Copy, Upload, CheckCircle, MessageCircle, X, Send, Wallet } from "lucide-react";
import { Web3WalletConnect } from "@/components/deposit/Web3WalletConnect";
import { Separator } from "@/components/ui/separator";
import { VideoBackground } from "@/components/layout/VideoBackground";

const WALLET_ADDRESS = "0xf10611c621Ecd32Ed5207f6f160cACe55C953692";

export default function Deposit() {
  const [amount, setAmount] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showChatbot, setShowChatbot] = useState(false);
  const [chatStep, setChatStep] = useState(0);
  const [receiptTx, setReceiptTx] = useState<any>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  const copyAddress = async () => {
    await navigator.clipboard.writeText(WALLET_ADDRESS);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Address copied!", description: "Wallet address copied to clipboard" });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setReceipt(e.target.files[0]);
      setChatStep(2);
    }
  };

  const handleSubmit = async () => {
    if (!user || !amount || !receipt) {
      toast({ title: "Error", description: "Please fill all fields and upload receipt", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      // Upload receipt to private storage (path is stored, signed URLs are
      // generated on demand for both the user and admins).
      const fileExt = receipt.name.split('.').pop();
      const filePath = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('receipts')
        .upload(filePath, receipt, {
          cacheControl: '3600',
          upsert: false,
          contentType: receipt.type || undefined,
        });

      if (uploadError) throw uploadError;

      // Verify the upload landed by issuing a short-lived signed URL.
      const { data: signed, error: signedErr } = await supabase.storage
        .from('receipts')
        .createSignedUrl(filePath, 60);
      if (signedErr || !signed?.signedUrl) {
        throw new Error('Receipt upload could not be verified. Please retry.');
      }

      // Create transaction — store the storage path, not a public URL.
      const { data: txRow, error: txError } = await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
          type: 'deposit',
          amount: parseFloat(amount),
          network: 'bep20',
          receipt_url: filePath,
          status: 'pending'
        })
        .select()
        .single();

      if (txError) throw txError;
      setReceiptTx(txRow);


      // Send admin notification
      await supabase.functions.invoke('send-admin-notification', {
        body: {
          type: 'deposit',
          data: {
            userEmail: user.email,
            userName: user.user_metadata?.full_name || 'User',
            amount: parseFloat(amount),
            network: 'BEP20',
            timestamp: new Date().toLocaleString()
          }
        }
      });

      // Log activity
      await supabase.from('activity_logs').insert({
        user_id: user.id,
        action_type: 'deposit_request',
        description: `Requested deposit of $${amount} via USDT BNB`
      });

      toast({ title: "Deposit Submitted!", description: "Our cutting-edge technology will process your deposit instantly." });
      setShowChatbot(false);
      setAmount("");
      setReceipt(null);
      setChatStep(0);
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const chatMessages = [
    { type: 'bot', message: "Hi! I'll help you complete your deposit. First, please upload your payment receipt or screenshot." },
    { type: 'user', message: receipt ? `Uploaded: ${receipt.name}` : "..." },
    { type: 'bot', message: "Great! I've received your receipt. Click 'Submit Deposit' to complete your request." },
  ];

  return (
    <DashboardLayout>
      <VideoBackground />
      <div className="space-y-6 relative z-10">
        <div className="prestige-card p-6">
          <span className="eyebrow">Treasury · USDT BEP20</span>
          <h1 className="text-2xl md:text-3xl font-display font-black text-foreground mt-2">
            <span className="prestige-text">Deposit Funds</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Instant settlement via BNB Smart Chain. Receipts are stored securely and reviewed by our automated system.
          </p>
        </div>


        <div className="grid gap-6 lg:grid-cols-2">
          {/* Deposit Form */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="text-foreground">Deposit Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="amount">Amount (USDT)</Label>
                <Input
                  id="amount"
                  type="number"
                  placeholder="Enter amount"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="bg-input border-border"
                />
              </div>

              {/* Network Info - Auto Selected */}
              <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
                <p className="text-sm font-medium text-primary">Network: USDT BNB (BEP20)</p>
                <p className="text-xs text-muted-foreground mt-1">All deposits are processed via BNB Smart Chain</p>
              </div>

              {/* Wallet Address */}
              <div className="space-y-2">
                <Label>Deposit Address (USDT BNB)</Label>
                <div className="p-4 rounded-lg bg-secondary border border-border">
                  <div className="flex items-center justify-between gap-2">
                    <code className="text-sm text-primary break-all">{WALLET_ADDRESS}</code>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={copyAddress}
                      className="shrink-0"
                    >
                      {copied ? <CheckCircle className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Send USDT to this address, then upload your receipt below
                </p>
              </div>

              {/* Upload Receipt Button */}
              <Button
                className="w-full"
                onClick={() => setShowChatbot(true)}
                disabled={!amount}
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload Receipt & Submit
              </Button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <Separator className="w-full" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">Or connect wallet</span>
                </div>
              </div>

              {/* Web3 Wallet Connection */}
              <Web3WalletConnect 
                amount={amount} 
                onSuccess={() => {
                  setAmount("");
                  setReceipt(null);
                  setChatStep(0);
                }} 
              />
            </CardContent>
          </Card>

          {/* Instructions */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="text-foreground">How to Deposit</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-4 text-sm text-muted-foreground">
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">1</span>
                  <span>Enter the amount you wish to deposit</span>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">2</span>
                  <span>Our deposits are usually processed instantly by our cutting-edge technology</span>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">3</span>
                  <span>Copy the wallet address and send USDT via BNB Smart Chain</span>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">4</span>
                  <span>Upload your payment receipt/screenshot</span>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">5</span>
                  <span>Our system will verify and credit your deposit automatically</span>
                </li>
              </ol>

              <div className="mt-6 p-4 rounded-lg bg-primary/10 border border-primary/20">
                <p className="text-sm text-primary font-medium">Important Notes:</p>
                <ul className="mt-2 text-xs text-muted-foreground space-y-1">
                  <li>• Minimum deposit: $50</li>
                  <li>• Deposits are processed instantly by our cutting-edge technology</li>
                  <li>• Make sure to send the exact amount</li>
                  <li>• Contact support if you have any issues</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Chatbot Modal */}
        {showChatbot && (
          <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-md glass-card">
              <CardHeader className="flex flex-row items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageCircle className="h-5 w-5 text-primary" />
                  <CardTitle className="text-foreground">Upload Receipt</CardTitle>
                </div>
                <Button size="icon" variant="ghost" onClick={() => setShowChatbot(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Chat Messages */}
                <div className="space-y-3 max-h-60 overflow-y-auto">
                  {chatMessages.slice(0, chatStep + 1).map((msg, i) => (
                    <div key={i} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] p-3 rounded-lg text-sm ${
                        msg.type === 'user' 
                          ? 'bg-primary text-primary-foreground' 
                          : 'bg-secondary text-foreground'
                      }`}>
                        {msg.message}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Upload Input */}
                {chatStep === 0 && (
                  <div className="pt-4 border-t border-border">
                    <Label htmlFor="receipt" className="cursor-pointer">
                      <div className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-border rounded-lg hover:border-primary transition-colors">
                        <Upload className="h-5 w-5 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">Click to upload receipt</span>
                      </div>
                    </Label>
                    <Input
                      id="receipt"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </div>
                )}

                {/* Submit Button */}
                {chatStep >= 2 && (
                  <Button 
                    className="w-full" 
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      "Submitting..."
                    ) : (
                      <>
                        <Send className="h-4 w-4 mr-2" />
                        Submit Deposit
                      </>
                    )}
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
      <TransactionDetailModal transaction={receiptTx} open={!!receiptTx} onOpenChange={(o) => !o && setReceiptTx(null)} />
    </DashboardLayout>
  );
}