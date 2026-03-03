import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // 1. Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const userId = claimsData.claims.sub as string;

    // 2. Verify admin role
    const { data: isAdmin } = await authClient.rpc('has_role', {
      _user_id: userId,
      _role: 'admin'
    });

    if (!isAdmin) {
      return new Response(JSON.stringify({ error: 'Admin access required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // 3. Now use service role key for processing
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    let specificUserId: string | null = null;
    try {
      const body = await req.json();
      specificUserId = body?.user_id || null;
    } catch {
      // No body - process all
    }

    console.log('Starting daily returns processing...', specificUserId ? `for user ${specificUserId}` : 'for all users');

    // Log admin action
    await supabase.from('activity_logs').insert({
      user_id: userId,
      action_type: 'trigger_daily_returns',
      description: `Admin triggered daily returns processing${specificUserId ? ` for user ${specificUserId}` : ' for all users'}`,
    });

    let query = supabase
      .from('user_investments')
      .select(`
        id, user_id, amount, plan_id, total_earned, start_date, end_date, is_active,
        investment_plans ( daily_return_rate )
      `)
      .eq('is_active', true)
      .lte('start_date', new Date().toISOString())
      .gte('end_date', new Date().toISOString());

    if (specificUserId) {
      query = query.eq('user_id', specificUserId);
    }

    const { data: investments, error: investmentsError } = await query;

    if (investmentsError) {
      console.error('Error fetching investments:', investmentsError);
      throw investmentsError;
    }

    console.log(`Found ${investments?.length || 0} active investments to process`);

    let processedCount = 0;
    let totalCredited = 0;

    for (const investment of investments || []) {
      const dailyRate = (investment.investment_plans as any)?.daily_return_rate || 15;
      const dailyReturn = (investment.amount * dailyRate) / 100;

      // Use atomic balance update
      const { error: updateError } = await supabase.rpc('update_balance', {
        p_user_id: investment.user_id,
        p_balance_delta: 0,
        p_returns_delta: dailyReturn
      });

      if (updateError) {
        console.error(`Error updating profile ${investment.user_id}:`, updateError);
        continue;
      }

      const { error: investmentError } = await supabase
        .from('user_investments')
        .update({ total_earned: (investment.total_earned || 0) + dailyReturn })
        .eq('id', investment.id);

      if (investmentError) {
        console.error(`Error updating investment ${investment.id}:`, investmentError);
        continue;
      }

      await supabase.from('transactions').insert({
        user_id: investment.user_id,
        type: 'investment_return',
        amount: dailyReturn,
        status: 'approved',
        reference_id: investment.id,
        admin_note: `Daily return (${dailyRate}%) from investment`
      });

      processedCount++;
      totalCredited += dailyReturn;
    }

    // Expire old investments
    await supabase
      .from('user_investments')
      .update({ is_active: false })
      .lt('end_date', new Date().toISOString())
      .eq('is_active', true);

    console.log(`Processed ${processedCount} investments, credited $${totalCredited.toFixed(2)} total`);

    return new Response(
      JSON.stringify({
        success: true,
        processed: processedCount,
        totalCredited: totalCredited.toFixed(2),
        message: `Successfully processed ${processedCount} investments`
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in process-daily-returns:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
