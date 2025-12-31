import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { Users, DollarSign, Check, X, Eye, Edit, Key, RefreshCw } from "lucide-react";
import { format } from "date-fns";

export default function Admin() {
  const { isAdmin, isLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [users, setUsers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [balanceAmount, setBalanceAmount] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoading && !isAdmin) {
      navigate('/dashboard');
    } else if (isAdmin) {
      fetchData();
    }
  }, [isAdmin, isLoading]);

  const fetchData = async () => {
    const [usersRes, txRes] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('transactions').select('*, profiles(full_name, email)').order('created_at', { ascending: false })
    ]);
    if (usersRes.data) setUsers(usersRes.data);
    if (txRes.data) setTransactions(txRes.data);
    setLoading(false);
  };

  const updateBalance = async (add: boolean) => {
    if (!selectedUser || !balanceAmount) return;
    const amount = parseFloat(balanceAmount) * (add ? 1 : -1);
    const newBalance = Math.max(0, (selectedUser.balance || 0) + amount);
    
    await supabase.from('profiles').update({ balance: newBalance }).eq('id', selectedUser.id);
    await supabase.from('transactions').insert({
      user_id: selectedUser.id, type: add ? 'deposit' : 'withdrawal',
      amount: Math.abs(amount), status: 'approved', admin_note: 'Manual adjustment by admin'
    });
    
    toast({ title: "Balance Updated" });
    setSelectedUser(null);
    setBalanceAmount("");
    fetchData();
  };

  const resetPassword = async () => {
    if (!selectedUser || !newPassword) return;
    // Note: This requires admin API - for now we mark password_reset_required
    await supabase.from('profiles').update({ password_reset_required: true }).eq('id', selectedUser.id);
    toast({ title: "Password Reset Required", description: "User will be prompted to change password on next login" });
    setSelectedUser(null);
    setNewPassword("");
  };

  const handleTransaction = async (approve: boolean) => {
    if (!selectedTx) return;
    const status = approve ? 'approved' : 'rejected';
    
    await supabase.from('transactions').update({ 
      status, 
      rejection_reason: approve ? null : rejectionReason 
    }).eq('id', selectedTx.id);

    if (selectedTx.type === 'deposit' && approve) {
      const { data: profile } = await supabase.from('profiles').select('balance').eq('id', selectedTx.user_id).single();
      await supabase.from('profiles').update({ balance: (profile?.balance || 0) + selectedTx.amount }).eq('id', selectedTx.user_id);
    } else if (selectedTx.type === 'withdrawal' && !approve) {
      const { data: profile } = await supabase.from('profiles').select('balance').eq('id', selectedTx.user_id).single();
      await supabase.from('profiles').update({ balance: (profile?.balance || 0) + selectedTx.amount }).eq('id', selectedTx.user_id);
      await supabase.from('transactions').insert({
        user_id: selectedTx.user_id, type: 'refund', amount: selectedTx.amount, status: 'approved'
      });
    }

    toast({ title: approve ? "Transaction Approved" : "Transaction Rejected" });
    setSelectedTx(null);
    setRejectionReason("");
    fetchData();
  };

  if (loading) return <DashboardLayout><div className="flex justify-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-primary"></div></div></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <h1 className="text-2xl md:text-3xl font-display font-black text-foreground">Admin Panel</h1>

        <Tabs defaultValue="users">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="deposits">Deposits</TabsTrigger>
            <TabsTrigger value="withdrawals">Withdrawals</TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="space-y-4">
            {users.map(user => (
              <Card key={user.id} className="glass-card">
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-foreground">{user.full_name || 'No Name'}</p>
                      <p className="text-sm text-muted-foreground">{user.email}</p>
                      <p className="text-xs text-muted-foreground">Balance: <span className="gold-text">${user.balance?.toLocaleString() || 0}</span></p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => setSelectedUser(user)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="deposits" className="space-y-4">
            {transactions.filter(t => t.type === 'deposit' && t.status === 'pending').map(tx => (
              <Card key={tx.id} className="glass-card">
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-foreground">${tx.amount.toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground">{tx.profiles?.email}</p>
                      {tx.receipt_url && <a href={tx.receipt_url} target="_blank" className="text-xs text-primary hover:underline">View Receipt</a>}
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" className="bg-green-600" onClick={() => { setSelectedTx(tx); handleTransaction(true); }}><Check className="h-4 w-4" /></Button>
                      <Button size="sm" variant="destructive" onClick={() => setSelectedTx(tx)}><X className="h-4 w-4" /></Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="withdrawals" className="space-y-4">
            {transactions.filter(t => t.type === 'withdrawal' && t.status === 'pending').map(tx => (
              <Card key={tx.id} className="glass-card">
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-foreground">${tx.amount.toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground">{tx.profiles?.email}</p>
                      <p className="text-xs text-muted-foreground font-mono">{tx.wallet_address}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" className="bg-green-600" onClick={() => { setSelectedTx(tx); handleTransaction(true); }}><Check className="h-4 w-4" /></Button>
                      <Button size="sm" variant="destructive" onClick={() => setSelectedTx(tx)}><X className="h-4 w-4" /></Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>

        {/* User Edit Modal */}
        <Dialog open={!!selectedUser && !selectedTx} onOpenChange={() => setSelectedUser(null)}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle>Edit User: {selectedUser?.email}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Adjust Balance</Label><Input type="number" value={balanceAmount} onChange={e => setBalanceAmount(e.target.value)} placeholder="Amount" className="bg-input" /></div>
              <div className="flex gap-2">
                <Button onClick={() => updateBalance(true)} className="flex-1 bg-green-600">Add</Button>
                <Button onClick={() => updateBalance(false)} variant="destructive" className="flex-1">Deduct</Button>
              </div>
              <div><Label>Reset Password</Label><Input value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="New password" className="bg-input" /></div>
              <Button onClick={resetPassword} variant="outline" className="w-full"><Key className="h-4 w-4 mr-2" />Force Password Reset</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Rejection Modal */}
        <Dialog open={!!selectedTx && selectedTx.status === 'pending'} onOpenChange={() => setSelectedTx(null)}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle>Reject Transaction</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Rejection Reason</Label><Textarea value={rejectionReason} onChange={e => setRejectionReason(e.target.value)} placeholder="Enter reason..." className="bg-input" /></div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSelectedTx(null)}>Cancel</Button>
              <Button variant="destructive" onClick={() => handleTransaction(false)}>Reject</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
