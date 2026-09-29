import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { Users, DollarSign, Check, X, Eye, Edit, Key, RefreshCw, Plus, Zap, ArrowDownCircle, ArrowUpCircle, TrendingUp, Lock, Unlock, Wallet, Activity, MessageCircle, ExternalLink, UserCog, ShieldCheck, Gift, Bell } from "lucide-react";
import { format } from "date-fns";
import { AdminTransactionDetailModal } from "@/components/admin/AdminTransactionDetailModal";
import { PlatformGrowthChart } from "@/components/admin/PlatformGrowthChart";
import { AdminActivityLogs } from "@/components/admin/AdminActivityLogs";
import { VoucherManagement } from "@/components/admin/VoucherManagement";
import { AdminNotifications } from "@/components/admin/AdminNotifications";
import { AdminStatsCards } from "@/components/admin/AdminStatsCards";
import { AdminOrderBook } from "@/components/admin/AdminOrderBook";
import { Link } from "react-router-dom";

type TransactionType = 'deposit' | 'withdrawal' | 'investment' | 'return' | 'referral_bonus' | 'refund';

export default function Admin() {
  const { isAdmin, isModerator, isLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [users, setUsers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [balanceAmount, setBalanceAmount] = useState("");
  const [balanceType, setBalanceType] = useState<"balance" | "investment_returns">("balance");
  const [newPassword, setNewPassword] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [loading, setLoading] = useState(true);
  
  // New transaction modal state
  const [showNewTxModal, setShowNewTxModal] = useState(false);
  const [newTxUserId, setNewTxUserId] = useState("");
  const [newTxType, setNewTxType] = useState<TransactionType>("deposit");
  const [newTxAmount, setNewTxAmount] = useState("");
  const [newTxNote, setNewTxNote] = useState("");
  
  // Trigger returns modal
  const [showReturnsModal, setShowReturnsModal] = useState(false);
  const [returnsUserId, setReturnsUserId] = useState("");
  const [processingReturns, setProcessingReturns] = useState(false);
  const [adminPin, setAdminPin] = useState("");
  
  // Balance lock modal
  const [showLockModal, setShowLockModal] = useState(false);
  const [lockUser, setLockUser] = useState<any>(null);
  const [lockReason, setLockReason] = useState("");
  
  // Transaction detail modal
  const [viewTx, setViewTx] = useState<any>(null);

  // Determine if user has access (admin or moderator)
  const hasAccess = isAdmin || isModerator;
  // Moderators can only view - not edit
  const canEdit = isAdmin;

  useEffect(() => {
    console.log('Admin check - isLoading:', isLoading, 'isAdmin:', isAdmin, 'isModerator:', isModerator);
    if (!isLoading && !hasAccess) {
      console.log('Not admin or moderator, redirecting to dashboard');
      navigate('/dashboard');
    } else if (!isLoading && hasAccess) {
      console.log('Access confirmed, fetching data');
      fetchData();
    }
  }, [isAdmin, isModerator, isLoading]);

  // Real-time subscription for transactions
  useEffect(() => {
    if (!hasAccess) return;
    
    const channel = supabase
      .channel('admin-transactions')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions'
        },
        async (payload) => {
          console.log('Transaction change:', payload);
          
          if (payload.eventType === 'INSERT') {
            const newTx = payload.new as any;
            // Fetch profile info for the new transaction
            const { data: profile } = await supabase.from('profiles').select('full_name, email').eq('id', newTx.user_id).single();
            const enrichedTx = { ...newTx, profiles: profile };
            setTransactions(prev => [enrichedTx, ...prev]);
            toast({ title: "New Transaction", description: `${newTx.type} of $${newTx.amount} received` });
          } else if (payload.eventType === 'UPDATE') {
            const updatedTx = payload.new as any;
            const { data: profile } = await supabase.from('profiles').select('full_name, email').eq('id', updatedTx.user_id).single();
            const enrichedTx = { ...updatedTx, profiles: profile };
            setTransactions(prev => prev.map(tx => tx.id === updatedTx.id ? enrichedTx : tx));
          } else if (payload.eventType === 'DELETE') {
            const oldTx = payload.old as any;
            setTransactions(prev => prev.filter(tx => tx.id !== oldTx.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [hasAccess]);

  const fetchData = async () => {
    setLoading(true);
    try {
      console.log('Fetching admin data...');
      
      // Fetch users
      const usersRes = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
      console.log('Users fetched:', usersRes.data?.length, usersRes.error);
      if (usersRes.data) setUsers(usersRes.data);
      if (usersRes.error) console.error('Users fetch error:', usersRes.error);
      
      // Fetch transactions - try with join first
      let txData: any[] = [];
      const txRes = await supabase
        .from('transactions')
        .select('*, profiles!transactions_user_id_fkey(full_name, email)')
        .order('created_at', { ascending: false })
        .limit(500);
      
      console.log('Transactions fetched:', txRes.data?.length, txRes.error);
      
      if (txRes.data && !txRes.error) {
        txData = txRes.data;
      } else {
        console.warn('Transactions join failed, trying fallback...');
        // Fallback: fetch transactions without join
        const fallbackRes = await supabase
          .from('transactions')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(500);
        
        console.log('Fallback transactions:', fallbackRes.data?.length, fallbackRes.error);
        
        if (fallbackRes.data) {
          // Enrich with profile data
          txData = await Promise.all(fallbackRes.data.map(async (tx) => {
            const { data: profile } = await supabase
              .from('profiles')
              .select('full_name, email')
              .eq('id', tx.user_id)
              .single();
            return { ...tx, profiles: profile };
          }));
        }
      }
      
      setTransactions(txData);
      console.log('Final transactions count:', txData.length);
    } catch (error) {
      console.error('Fetch error:', error);
      toast({ title: "Error", description: "Failed to load data. Please refresh.", variant: "destructive" });
    }
    setLoading(false);
  };

  const updateBalance = async (add: boolean) => {
    if (!selectedUser || !balanceAmount) return;
    const amount = parseFloat(balanceAmount) * (add ? 1 : -1);
    
    const balanceDelta = balanceType === "balance" ? amount : 0;
    const returnsDelta = balanceType === "investment_returns" ? amount : 0;
    
    await (supabase.rpc as any)('update_balance', { p_user_id: selectedUser.id, p_balance_delta: balanceDelta, p_returns_delta: returnsDelta });
    
    const txType = add ? 'deposit' : 'withdrawal' as const;
    await supabase.from('transactions').insert({
      user_id: selectedUser.id, 
      type: txType,
      amount: Math.abs(amount), 
      status: 'approved' as const, 
      admin_note: `System ${balanceType} adjustment: ${add ? '+' : '-'}$${Math.abs(amount)} - Automatically approved by the system`
    });
    
    toast({ title: "Balance Updated", description: `${balanceType === 'balance' ? 'Main balance' : 'Investment returns'} ${add ? 'increased' : 'decreased'} by $${Math.abs(amount)}` });
    setSelectedUser(null);
    setBalanceAmount("");
    fetchData();
  };

  const resetPassword = async () => {
    if (!selectedUser) return;
    await supabase.from('profiles').update({ password_reset_required: true }).eq('id', selectedUser.id);
    toast({ title: "Password Reset Required", description: "User will be prompted to change password on next login" });
    setSelectedUser(null);
    setNewPassword("");
  };

  const handleTransaction = async (approve: boolean) => {
    if (!selectedTx) return;
    const status = approve ? 'approved' : 'rejected';
    
    const updateData: any = { 
      status, 
      rejection_reason: approve ? null : rejectionReason,
      admin_note: approve ? 'Automatically approved by the system' : `Rejected by the system: ${rejectionReason}`
    };
    
    await supabase.from('transactions').update(updateData).eq('id', selectedTx.id);

    // Handle deposit approval - add to balance atomically
    if (selectedTx.type === 'deposit' && approve) {
      await (supabase.rpc as any)('update_balance', { p_user_id: selectedTx.user_id, p_balance_delta: selectedTx.amount, p_returns_delta: 0 });
    }
    
    // Handle withdrawal rejection - refund the amount atomically
    if (selectedTx.type === 'withdrawal' && !approve) {
      await (supabase.rpc as any)('update_balance', { p_user_id: selectedTx.user_id, p_balance_delta: selectedTx.amount, p_returns_delta: 0 });
    }

    toast({ title: approve ? "Transaction Approved" : "Transaction Rejected" });
    setSelectedTx(null);
    setRejectionReason("");
    fetchData();
  };

  const createTransaction = async () => {
    if (!newTxUserId || !newTxAmount || !newTxType) {
      toast({ title: "Error", description: "Please fill all required fields", variant: "destructive" });
      return;
    }

    const amount = parseFloat(newTxAmount);
    
    // Create the transaction
    const { error: txError } = await supabase.from('transactions').insert({
      user_id: newTxUserId,
      type: newTxType as any,
      amount,
      status: 'approved' as const,
      admin_note: newTxNote ? `${newTxNote} - Automatically approved by the system` : `System initiated ${newTxType} - Automatically approved by the system`
    });

    if (txError) {
      toast({ title: "Error", description: txError.message, variant: "destructive" });
      return;
    }

    // Update balance atomically based on transaction type
    if (newTxType === 'deposit' || newTxType === 'refund' || newTxType === 'referral_bonus') {
      await (supabase.rpc as any)('update_balance', { p_user_id: newTxUserId, p_balance_delta: amount, p_returns_delta: 0 });
    } else if (newTxType === 'withdrawal' || newTxType === 'investment') {
      await (supabase.rpc as any)('update_balance', { p_user_id: newTxUserId, p_balance_delta: -amount, p_returns_delta: 0 });
    } else if (newTxType === 'return') {
      await (supabase.rpc as any)('update_balance', { p_user_id: newTxUserId, p_balance_delta: 0, p_returns_delta: amount });
    }

    toast({ title: "Transaction Created", description: `${newTxType} of $${amount} created successfully` });
    setShowNewTxModal(false);
    setNewTxUserId("");
    setNewTxAmount("");
    setNewTxType("deposit");
    setNewTxNote("");
    fetchData();
  };

  const triggerDailyReturns = async () => {
    setProcessingReturns(true);
    
    try {
      const response = await supabase.functions.invoke('process-daily-returns', {
        body: returnsUserId ? { user_id: returnsUserId } : {}
      });

      if (response.error) throw response.error;

      toast({ 
        title: "Daily Returns Processed", 
        description: `Processed ${response.data?.processed || 0} investments, credited $${response.data?.totalCredited || 0}` 
      });
      
      setShowReturnsModal(false);
      setReturnsUserId("");
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
    
    setProcessingReturns(false);
  };

  if (loading) return <DashboardLayout><div className="flex justify-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-primary"></div></div></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Prestige header band */}
        <div className="prestige-card kinetic-glass relative overflow-hidden p-6 md:p-8">
          <div className="absolute inset-0 bg-gradient-prestige opacity-20 pointer-events-none" />
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-accent/10 blur-3xl pointer-events-none" />
          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="eyebrow flex items-center gap-2">
                <ShieldCheck className="h-3 w-3 text-accent" /> Operations · {isModerator && !isAdmin ? "Moderator view" : "Administrator console"}
              </span>
              <h1 className="text-2xl md:text-3xl font-display font-bold mt-2 text-foreground">
                System <span className="prestige-text">control</span> panel
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Live oversight of users, capital flows, vouchers and platform health.
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button onClick={fetchData} variant="outline" size="sm" className="gap-2">
                <RefreshCw className="h-4 w-4" /> Refresh
              </Button>
              {canEdit && (
                <>
                  <Button onClick={() => setShowNewTxModal(true)} size="sm" className="gap-2 bg-gradient-gold text-accent-foreground hover:opacity-95 shadow-gold">
                    <Plus className="h-4 w-4" /> New transaction
                  </Button>
                  <Button onClick={() => setShowReturnsModal(true)} variant="outline" size="sm" className="gap-2">
                    <Zap className="h-4 w-4" /> Trigger returns
                  </Button>
                </>
              )}
              <Link to="/admin/chat">
                <Button variant="secondary" size="sm" className="gap-2">
                  <MessageCircle className="h-4 w-4" /> Support inbox
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* KPI grid */}
        <AdminStatsCards />

        {/* Platform Growth Chart + Live Order Book */}
        <div className="grid lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <PlatformGrowthChart />
          </div>
          <AdminOrderBook />
        </div>

        {/* Voucher Management - Admin Only */}
        {canEdit && <VoucherManagement />}

        {/* Notifications Management - Admin Only */}
        {canEdit && <AdminNotifications />}

        <Tabs defaultValue="users">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="deposits">Pending Deposits</TabsTrigger>
            <TabsTrigger value="withdrawals">Pending Withdrawals</TabsTrigger>
            <TabsTrigger value="all">All Transactions</TabsTrigger>
            <TabsTrigger value="activity">Activity Logs</TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="space-y-4">
            {users.map(user => (
              <Card key={user.id} className="glass-card">
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-foreground">{user.full_name || 'No Name'}</p>
                        {user.balance_locked && (
                          <Badge variant="destructive" className="text-xs gap-1">
                            <Lock className="h-3 w-3" /> Locked
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{user.email}</p>
                      <div className="flex gap-4 text-xs text-muted-foreground mt-1">
                        <span>Balance: <span className="gold-text">${user.balance?.toLocaleString() || 0}</span></span>
                        <span>Returns: <span className="text-green-400">${user.investment_returns?.toLocaleString() || 0}</span></span>
                      </div>
                      {user.withdrawal_password_hash && (
                        <Badge variant="outline" className="mt-2 text-[10px] gap-1 border-accent/40 text-accent">
                          <Lock className="h-3 w-3" /> PIN set
                        </Badge>
                      )}
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      <Button 
                        size="sm" 
                        variant={user.balance_locked ? "default" : "outline"}
                        onClick={() => {
                          setLockUser(user);
                          setLockReason(user.balance_lock_reason || "");
                          setShowLockModal(true);
                        }}
                        title={user.balance_locked ? "Unlock Balance" : "Lock Balance"}
                        disabled={!canEdit}
                      >
                        {user.balance_locked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                      </Button>
                      <Button 
                        size="sm" 
                        variant="secondary"
                        onClick={async () => {
                          // Check current role status
                          const { data: roleData } = await supabase
                            .from('user_roles')
                            .select('role')
                            .eq('user_id', user.id)
                            .eq('role', 'moderator')
                            .single();
                          
                          if (roleData) {
                            // Remove moderator role
                            await supabase.from('user_roles').delete().eq('user_id', user.id).eq('role', 'moderator');
                            toast({ title: "Role Removed", description: `${user.full_name || user.email} is no longer a moderator` });
                          } else {
                            // Add moderator role
                            await supabase.from('user_roles').insert({ user_id: user.id, role: 'moderator' });
                            toast({ title: "Moderator Assigned", description: `${user.full_name || user.email} is now a moderator` });
                          }
                          fetchData();
                        }}
                        title="Toggle Moderator Role"
                        disabled={!canEdit}
                      >
                        <UserCog className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setSelectedUser(user)} disabled={!canEdit}>
                        <Edit className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="deposits" className="space-y-4">
            {transactions.filter(t => t.type === 'deposit' && t.status === 'pending').length === 0 && (
              <p className="text-center text-muted-foreground py-8">No pending deposits</p>
            )}
            {transactions.filter(t => t.type === 'deposit' && t.status === 'pending').map(tx => (
              <Card key={tx.id} className="glass-card">
                <CardContent className="py-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex-1">
                      <p className="font-medium text-foreground">${tx.amount.toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground">{tx.profiles?.full_name || tx.profiles?.email}</p>
                      <p className="text-xs text-muted-foreground">{format(new Date(tx.created_at), 'MMM dd, yyyy HH:mm')}</p>
                      {tx.network && <p className="text-xs text-muted-foreground">Network: {tx.network.toUpperCase()}</p>}
                    </div>
                    {tx.receipt_url && (
                      <div className="flex-shrink-0">
                        <a href={tx.receipt_url} target="_blank" rel="noopener noreferrer">
                          <img 
                            src={tx.receipt_url} 
                            alt="Receipt" 
                            className="w-20 h-20 object-cover rounded-lg border border-border hover:opacity-80 transition-opacity cursor-pointer"
                          />
                        </a>
                        <a href={tx.receipt_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary hover:underline mt-1">
                          <Eye className="h-3 w-3" /> View Full
                        </a>
                      </div>
                    )}
                    <div className="flex gap-2">
                      <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => { setSelectedTx({...tx, _approve: true}); handleTransaction(true); }} disabled={!canEdit}>
                        <Check className="h-4 w-4 mr-1" /> Approve
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => setSelectedTx(tx)} disabled={!canEdit}>
                        <X className="h-4 w-4 mr-1" /> Reject
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="withdrawals" className="space-y-4">
            {transactions.filter(t => t.type === 'withdrawal' && t.status === 'pending').length === 0 && (
              <p className="text-center text-muted-foreground py-8">No pending withdrawals</p>
            )}
            {transactions.filter(t => t.type === 'withdrawal' && t.status === 'pending').map(tx => (
              <Card key={tx.id} className="glass-card">
                <CardContent className="py-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex-1">
                      <p className="font-medium text-foreground">${tx.amount.toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground">{tx.profiles?.full_name || tx.profiles?.email}</p>
                      <p className="text-xs text-muted-foreground">{format(new Date(tx.created_at), 'MMM dd, yyyy HH:mm')}</p>
                      {tx.network && <p className="text-xs text-muted-foreground">Network: {tx.network.toUpperCase()}</p>}
                    </div>
                    {tx.wallet_address && (
                      <div className="flex-1 p-3 rounded-lg bg-secondary/50">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                          <Wallet className="h-3 w-3" /> Wallet Address
                        </div>
                        <p className="text-sm font-mono text-foreground break-all">{tx.wallet_address}</p>
                      </div>
                    )}
                    <div className="flex gap-2">
                      <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => { setSelectedTx({...tx, _approve: true}); handleTransaction(true); }} disabled={!canEdit}>
                        <Check className="h-4 w-4 mr-1" /> Approve
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => setSelectedTx(tx)} disabled={!canEdit}>
                        <X className="h-4 w-4 mr-1" /> Reject
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="all" className="space-y-4">
            {transactions.map(tx => (
              <Card key={tx.id} className="glass-card cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setViewTx(tx)}>
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        tx.type === 'deposit' ? 'bg-green-500/20' :
                        tx.type === 'withdrawal' ? 'bg-red-500/20' :
                        tx.type === 'return' ? 'bg-primary/20' :
                        'bg-muted'
                      }`}>
                        {tx.type === 'deposit' && <ArrowDownCircle className="h-5 w-5 text-green-500" />}
                        {tx.type === 'withdrawal' && <ArrowUpCircle className="h-5 w-5 text-red-500" />}
                        {tx.type === 'return' && <TrendingUp className="h-5 w-5 text-primary" />}
                        {tx.type === 'investment' && <TrendingUp className="h-5 w-5 text-blue-500" />}
                        {(tx.type === 'referral_bonus' || tx.type === 'refund' || tx.type === 'referral_commission') && <DollarSign className="h-5 w-5 text-green-500" />}
                      </div>
                      <div>
                        <p className="font-medium text-foreground capitalize">{tx.type.replace('_', ' ')}</p>
                        <p className="text-sm text-muted-foreground">{tx.profiles?.email}</p>
                        <p className="text-xs text-muted-foreground">{format(new Date(tx.created_at), 'MMM dd, yyyy HH:mm')}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`font-bold ${tx.type === 'withdrawal' || tx.type === 'investment' ? 'text-red-400' : 'text-green-400'}`}>
                        {tx.type === 'withdrawal' || tx.type === 'investment' ? '-' : '+'}${tx.amount.toLocaleString()}
                      </p>
                      <Badge variant={tx.status === 'approved' ? 'default' : tx.status === 'rejected' ? 'destructive' : 'secondary'}>
                        {tx.status}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="activity">
            <AdminActivityLogs />
          </TabsContent>
        </Tabs>

        {/* User Edit Modal */}
        <Dialog open={!!selectedUser && !selectedTx} onOpenChange={() => setSelectedUser(null)}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle>Edit User: {selectedUser?.email}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Balance Type</Label>
                <Select value={balanceType} onValueChange={(v: "balance" | "investment_returns") => setBalanceType(v)}>
                  <SelectTrigger className="bg-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="balance">Main Balance (${selectedUser?.balance || 0})</SelectItem>
                    <SelectItem value="investment_returns">Investment Returns (${selectedUser?.investment_returns || 0})</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Adjust Amount</Label>
                <Input type="number" value={balanceAmount} onChange={e => setBalanceAmount(e.target.value)} placeholder="Amount" className="bg-input" />
              </div>
              <div className="flex gap-2">
                <Button onClick={() => updateBalance(true)} className="flex-1 bg-green-600">Add</Button>
                <Button onClick={() => updateBalance(false)} variant="destructive" className="flex-1">Deduct</Button>
              </div>
              <div className="pt-4 border-t border-border space-y-2">
                <Button onClick={resetPassword} variant="outline" className="w-full"><Key className="h-4 w-4 mr-2" />Force Password Reset</Button>
                <div className="space-y-2">
                  <Label>Set Withdrawal PIN (4 digits)</Label>
                  <div className="flex items-center gap-2">
                    <InputOTP maxLength={4} value={adminPin} onChange={setAdminPin} pattern="[0-9]*" inputMode="numeric">
                      <InputOTPGroup>
                        <InputOTPSlot index={0} />
                        <InputOTPSlot index={1} />
                        <InputOTPSlot index={2} />
                        <InputOTPSlot index={3} />
                      </InputOTPGroup>
                    </InputOTP>
                    <Button 
                      variant="outline"
                      disabled={adminPin.length !== 4}
                      onClick={async () => {
                        if (!/^\d{4}$/.test(adminPin)) {
                          toast({ title: "Error", description: "PIN must be exactly 4 digits", variant: "destructive" });
                          return;
                        }
                        const { error } = await (supabase.rpc as any)('admin_set_withdrawal_pin', { 
                          target_user_id: selectedUser.id, 
                          pin: adminPin 
                        });
                        if (error) {
                          toast({ title: "Error", description: error.message, variant: "destructive" });
                          return;
                        }
                        toast({ title: "Success", description: "Withdrawal PIN set for user" });
                        setAdminPin('');
                        fetchData();
                      }}
                    >
                      <Lock className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {selectedUser?.withdrawal_password_hash && (
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={async () => {
                      await supabase.from('profiles').update({ withdrawal_password_hash: null }).eq('id', selectedUser.id);
                      toast({ title: "Withdrawal PIN Reset", description: "User's withdrawal PIN has been removed" });
                      fetchData();
                      setSelectedUser(null);
                    }}
                  >
                    <Lock className="h-4 w-4 mr-2" />Reset Withdrawal PIN
                  </Button>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Rejection Modal */}
        <Dialog open={!!selectedTx && selectedTx.status === 'pending' && !selectedTx._approve} onOpenChange={() => setSelectedTx(null)}>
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

        {/* New Transaction Modal */}
        <Dialog open={showNewTxModal} onOpenChange={setShowNewTxModal}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle>Create Transaction on Behalf of User</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Select User</Label>
                <Select value={newTxUserId} onValueChange={setNewTxUserId}>
                  <SelectTrigger className="bg-input">
                    <SelectValue placeholder="Choose a user" />
                  </SelectTrigger>
                  <SelectContent>
                    {users.map(u => (
                      <SelectItem key={u.id} value={u.id}>{u.full_name || u.email}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Transaction Type</Label>
                <Select value={newTxType} onValueChange={(v: TransactionType) => setNewTxType(v)}>
                  <SelectTrigger className="bg-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="deposit">Deposit</SelectItem>
                    <SelectItem value="withdrawal">Withdrawal</SelectItem>
                    <SelectItem value="investment">Investment</SelectItem>
                    <SelectItem value="return">Investment Return</SelectItem>
                    <SelectItem value="referral_bonus">Referral Bonus</SelectItem>
                    <SelectItem value="refund">Refund</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Amount</Label>
                <Input type="number" value={newTxAmount} onChange={e => setNewTxAmount(e.target.value)} placeholder="0.00" className="bg-input" />
              </div>
              <div>
                <Label>System Note (Optional)</Label>
                <Textarea value={newTxNote} onChange={e => setNewTxNote(e.target.value)} placeholder="Add a note..." className="bg-input" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowNewTxModal(false)}>Cancel</Button>
              <Button onClick={createTransaction}>Create Transaction</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Trigger Returns Modal */}
        <Dialog open={showReturnsModal} onOpenChange={setShowReturnsModal}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle>Trigger Daily Investment Returns</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                This will calculate and credit 15% daily returns for active investments.
              </p>
              <div>
                <Label>Specific User (Optional)</Label>
                <Select value={returnsUserId || "all"} onValueChange={(v) => setReturnsUserId(v === "all" ? "" : v)}>
                  <SelectTrigger className="bg-input">
                    <SelectValue placeholder="All users" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Users</SelectItem>
                    {users.map(u => (
                      <SelectItem key={u.id} value={u.id}>{u.full_name || u.email}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowReturnsModal(false)}>Cancel</Button>
              <Button onClick={triggerDailyReturns} disabled={processingReturns}>
                {processingReturns ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Zap className="h-4 w-4 mr-2" />
                    Trigger Returns
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Balance Lock Modal */}
        <Dialog open={showLockModal} onOpenChange={setShowLockModal}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {lockUser?.balance_locked ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                {lockUser?.balance_locked ? 'Unlock' : 'Lock'} Balance
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-2">
                  User: <span className="font-medium text-foreground">{lockUser?.full_name || lockUser?.email}</span>
                </p>
                <p className="text-sm text-muted-foreground">
                  Current Balance: <span className="gold-text">${lockUser?.balance?.toLocaleString() || 0}</span>
                </p>
              </div>
              {!lockUser?.balance_locked && (
                <div className="space-y-2">
                  <Label htmlFor="lockReason">Reason for locking balance</Label>
                  <Textarea
                    id="lockReason"
                    placeholder="Enter reason for locking this user's balance..."
                    value={lockReason}
                    onChange={(e) => setLockReason(e.target.value)}
                    rows={3}
                  />
                </div>
              )}
              {lockUser?.balance_locked && lockUser?.balance_lock_reason && (
                <div className="p-3 bg-destructive/10 rounded-lg border border-destructive/20">
                  <p className="text-sm font-medium text-destructive mb-1">Current Lock Reason:</p>
                  <p className="text-sm text-muted-foreground">{lockUser.balance_lock_reason}</p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setShowLockModal(false); setLockUser(null); setLockReason(""); }}>
                Cancel
              </Button>
              <Button 
                variant={lockUser?.balance_locked ? "default" : "destructive"}
                onClick={async () => {
                  if (!lockUser) return;
                  const newLockState = !lockUser.balance_locked;
                  await supabase.from('profiles').update({ 
                    balance_locked: newLockState,
                    balance_lock_reason: newLockState ? lockReason : null
                  }).eq('id', lockUser.id);
                  toast({ 
                    title: newLockState ? "Balance Locked" : "Balance Unlocked",
                    description: `${lockUser.full_name || lockUser.email}'s balance has been ${newLockState ? 'locked' : 'unlocked'}`
                  });
                  setShowLockModal(false);
                  setLockUser(null);
                  setLockReason("");
                  fetchData();
                }}
              >
                {lockUser?.balance_locked ? (
                  <><Unlock className="h-4 w-4 mr-2" /> Unlock Balance</>
                ) : (
                  <><Lock className="h-4 w-4 mr-2" /> Lock Balance</>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Transaction Detail Modal */}
        <AdminTransactionDetailModal 
          transaction={viewTx} 
          open={!!viewTx} 
          onOpenChange={() => setViewTx(null)} 
        />
      </div>
    </DashboardLayout>
  );
}