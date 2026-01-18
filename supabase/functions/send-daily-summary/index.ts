import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("Resend_api_key");
const ADMIN_EMAIL = Deno.env.get("Admin_email");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function sendEmail(to: string[], subject: string, html: string) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: "Vortek Capital <onboarding@resend.dev>",
      to,
      subject,
      html,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to send email: ${error}`);
  }

  return response.json();
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (!ADMIN_EMAIL || !RESEND_API_KEY) {
      throw new Error("Missing required configuration");
    }

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);
    
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayISO = yesterday.toISOString();

    // Fetch all data in parallel for speed
    const [usersRes, transactionsRes, investmentsRes, activityRes, messagesRes] = await Promise.all([
      supabase.from('profiles').select('id, created_at').gte('created_at', yesterdayISO),
      supabase.from('transactions').select('*').gte('created_at', yesterdayISO),
      supabase.from('user_investments').select('*').gte('created_at', yesterdayISO),
      supabase.from('activity_logs').select('*').gte('created_at', yesterdayISO),
      supabase.from('chat_messages').select('*').eq('is_from_admin', false).gte('created_at', yesterdayISO),
    ]);

    const newUsers = usersRes.data?.length || 0;
    const transactions = transactionsRes.data || [];
    const investments = investmentsRes.data || [];
    const activities = activityRes.data || [];
    const messages = messagesRes.data || [];

    // Calculate stats
    const deposits = transactions.filter(t => t.type === 'deposit');
    const withdrawals = transactions.filter(t => t.type === 'withdrawal');
    const pendingDeposits = deposits.filter(t => t.status === 'pending');
    const pendingWithdrawals = withdrawals.filter(t => t.status === 'pending');
    const approvedDeposits = deposits.filter(t => t.status === 'approved');
    const approvedWithdrawals = withdrawals.filter(t => t.status === 'approved');
    
    const totalDeposited = approvedDeposits.reduce((sum, t) => sum + t.amount, 0);
    const totalWithdrawn = approvedWithdrawals.reduce((sum, t) => sum + t.amount, 0);
    const totalInvested = investments.reduce((sum, i) => sum + i.amount, 0);
    
    const logins = activities.filter(a => a.action_type === 'login').length;
    const uniqueLogins = new Set(activities.filter(a => a.action_type === 'login').map(a => a.user_id)).size;

    const date = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    const html = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0a0a0a; color: #fff; border-radius: 12px; overflow: hidden;">
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); padding: 30px; text-align: center;">
          <h1 style="margin: 0; font-size: 28px; color: #000;">📊 Daily Platform Summary</h1>
          <p style="margin: 10px 0 0; color: #000; opacity: 0.8;">${date}</p>
        </div>
        
        <!-- Quick Stats Grid -->
        <div style="padding: 20px;">
          <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-bottom: 20px;">
            <!-- New Users -->
            <div style="background: #1a1a1a; padding: 20px; border-radius: 10px; text-align: center; border: 1px solid #333;">
              <p style="margin: 0; font-size: 36px; font-weight: bold; color: #22c55e;">+${newUsers}</p>
              <p style="margin: 5px 0 0; color: #888; font-size: 14px;">New Users</p>
            </div>
            
            <!-- Active Sessions -->
            <div style="background: #1a1a1a; padding: 20px; border-radius: 10px; text-align: center; border: 1px solid #333;">
              <p style="margin: 0; font-size: 36px; font-weight: bold; color: #3b82f6;">${uniqueLogins}</p>
              <p style="margin: 5px 0 0; color: #888; font-size: 14px;">Unique Logins</p>
            </div>
          </div>
          
          <!-- Financial Summary -->
          <div style="background: #1a1a1a; padding: 20px; border-radius: 10px; margin-bottom: 15px; border: 1px solid #333;">
            <h2 style="margin: 0 0 15px; font-size: 18px; color: #f59e0b;">💰 Financial Activity</h2>
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #333; color: #888;">Total Deposits (Approved)</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #333; text-align: right; color: #22c55e; font-weight: bold;">$${totalDeposited.toLocaleString()}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #333; color: #888;">Total Withdrawals (Approved)</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #333; text-align: right; color: #ef4444; font-weight: bold;">$${totalWithdrawn.toLocaleString()}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #333; color: #888;">New Investments</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #333; text-align: right; color: #3b82f6; font-weight: bold;">$${totalInvested.toLocaleString()}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; color: #888;">Net Flow</td>
                <td style="padding: 10px 0; text-align: right; font-weight: bold; color: ${totalDeposited - totalWithdrawn >= 0 ? '#22c55e' : '#ef4444'};">
                  ${totalDeposited - totalWithdrawn >= 0 ? '+' : ''}$${(totalDeposited - totalWithdrawn).toLocaleString()}
                </td>
              </tr>
            </table>
          </div>
          
          <!-- Pending Actions -->
          ${pendingDeposits.length > 0 || pendingWithdrawals.length > 0 ? `
          <div style="background: #1a1a1a; padding: 20px; border-radius: 10px; margin-bottom: 15px; border: 1px solid #f59e0b;">
            <h2 style="margin: 0 0 15px; font-size: 18px; color: #f59e0b;">⚠️ Pending Actions Required</h2>
            ${pendingDeposits.length > 0 ? `
              <div style="background: #22c55e20; padding: 12px; border-radius: 6px; margin-bottom: 10px;">
                <span style="color: #22c55e; font-weight: bold;">${pendingDeposits.length} Pending Deposit${pendingDeposits.length > 1 ? 's' : ''}</span>
                <span style="color: #888;"> totaling </span>
                <span style="color: #22c55e; font-weight: bold;">$${pendingDeposits.reduce((s, t) => s + t.amount, 0).toLocaleString()}</span>
              </div>
            ` : ''}
            ${pendingWithdrawals.length > 0 ? `
              <div style="background: #ef444420; padding: 12px; border-radius: 6px;">
                <span style="color: #ef4444; font-weight: bold;">${pendingWithdrawals.length} Pending Withdrawal${pendingWithdrawals.length > 1 ? 's' : ''}</span>
                <span style="color: #888;"> totaling </span>
                <span style="color: #ef4444; font-weight: bold;">$${pendingWithdrawals.reduce((s, t) => s + t.amount, 0).toLocaleString()}</span>
              </div>
            ` : ''}
          </div>
          ` : ''}
          
          <!-- Support Messages -->
          ${messages.length > 0 ? `
          <div style="background: #1a1a1a; padding: 20px; border-radius: 10px; margin-bottom: 15px; border: 1px solid #333;">
            <h2 style="margin: 0 0 10px; font-size: 18px; color: #3b82f6;">💬 Support Messages</h2>
            <p style="margin: 0; color: #888;">${messages.length} new message${messages.length > 1 ? 's' : ''} received</p>
          </div>
          ` : ''}
          
          <!-- Activity Overview -->
          <div style="background: #1a1a1a; padding: 20px; border-radius: 10px; border: 1px solid #333;">
            <h2 style="margin: 0 0 15px; font-size: 18px; color: #a855f7;">📈 Activity Overview</h2>
            <div style="display: flex; gap: 20px; flex-wrap: wrap;">
              <div>
                <p style="margin: 0; font-size: 24px; font-weight: bold; color: #fff;">${logins}</p>
                <p style="margin: 0; color: #888; font-size: 12px;">Total Logins</p>
              </div>
              <div>
                <p style="margin: 0; font-size: 24px; font-weight: bold; color: #fff;">${investments.length}</p>
                <p style="margin: 0; color: #888; font-size: 12px;">New Investments</p>
              </div>
              <div>
                <p style="margin: 0; font-size: 24px; font-weight: bold; color: #fff;">${transactions.length}</p>
                <p style="margin: 0; color: #888; font-size: 12px;">Total Transactions</p>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Footer -->
        <div style="background: #111; padding: 20px; text-align: center; border-top: 1px solid #333;">
          <p style="margin: 0; color: #666; font-size: 12px;">Vortek Capital Daily Summary</p>
          <p style="margin: 5px 0 0; color: #444; font-size: 11px;">This is an automated email sent every 24 hours</p>
        </div>
      </div>
    `;

    const result = await sendEmail([ADMIN_EMAIL], `📊 Daily Summary - ${date}`, html);

    console.log("Daily summary sent:", result);

    return new Response(JSON.stringify({ success: true, stats: { newUsers, totalDeposited, totalWithdrawn, pendingDeposits: pendingDeposits.length, pendingWithdrawals: pendingWithdrawals.length } }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error sending daily summary:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);