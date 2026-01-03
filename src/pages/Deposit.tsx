import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Copy, Upload, CheckCircle, MessageCircle, X, Send } from "lucide-react";

const WALLET_ADDRESS = "0xf10611c621Ecd32Ed5207f6f160cACe55C953692";

const networks = [
  { value: "bep20", label: "BNB Smart Chain (BEP20)" },
  { value: "erc20", label: "Ethereum (ERC20)" },
  { value: "trc20", label: "Tron (TRC20)" },
];

export default function Deposit() {
  const [amount, setAmount] = useState("");
  const [network, setNetwork] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showChatbot, setShowChatbot] = useState(false);
  const [chatStep, setChatStep] = useState(0);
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
    if (!user || !amount || !network || !receipt) {
      toast({ title: "Error", description: "Please fill all fields and upload receipt", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      // Upload receipt to storage
      const fileExt = receipt.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('receipts')
        .upload(fileName, receipt);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('receipts')
        .getPublicUrl(fileName);

      // Create transaction
      const { error: txError } = await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
          type: 'deposit',
          amount: parseFloat(amount),
          network,
          receipt_url: urlData.publicUrl,
          status: 'pending'
        });

      if (txError) throw txError;

      toast({ title: "Deposit Submitted!", description: "Our system will automatically verify your deposit." });
      setShowChatbot(false);
      setAmount("");
      setNetwork("");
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
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-black text-foreground">Deposit Funds</h1>
          <p className="text-muted-foreground mt-1">Add funds to your investment account</p>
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

              <div className="space-y-2">
                <Label htmlFor="network">Network</Label>
                <Select value={network} onValueChange={setNetwork}>
                  <SelectTrigger className="bg-input border-border">
                    <SelectValue placeholder="Select network" />
                  </SelectTrigger>
                  <SelectContent>
                    {networks.map((n) => (
                      <SelectItem key={n.value} value={n.value}>{n.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Wallet Address */}
              <div className="space-y-2">
                <Label>Deposit Address (BNB USDT)</Label>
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
                disabled={!amount || !network}
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload Receipt & Submit
              </Button>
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
                  <span>Select the network you'll use for transfer</span>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">3</span>
                  <span>Copy the wallet address and send USDT</span>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">4</span>
                  <span>Upload your payment receipt/screenshot</span>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">5</span>
                  <span>Wait for system verification (usually within 24 hours)</span>
                </li>
              </ol>

              <div className="mt-6 p-4 rounded-lg bg-primary/10 border border-primary/20">
                <p className="text-sm text-primary font-medium">Important Notes:</p>
                <ul className="mt-2 text-xs text-muted-foreground space-y-1">
                  <li>• Minimum deposit: $50</li>
                  <li>• Deposits are processed within 24 hours</li>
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
    </DashboardLayout>
  );
}
