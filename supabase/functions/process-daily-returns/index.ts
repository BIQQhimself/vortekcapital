import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check if this is a manual trigger for a specific user
    let specificUserId: string | null = null;
    try {
      const body = await req.json();
      specificUserId = body?.user_id || null;
    } catch {
      // No body or invalid JSON - process all investments
    }

    console.log('Starting daily returns processing...', specificUserId ? `for user ${specificUserId}` : 'for all users');

    // Get all active investments
    let query = supabase
      .from('user_investments')
      .select(`
        id,
        user_id,
        amount,
        plan_id,
        total_earned,
        start_date,
        end_date,
        is_active,
        investment_plans (
          daily_return_rate
        )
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

      console.log(`Processing investment ${investment.id}: $${investment.amount} @ ${dailyRate}% = $${dailyReturn.toFixed(2)}`);

      // Update user's investment returns balance
      const { data: profile } = await supabase
        .from('profiles')
        .select('investment_returns')
        .eq('id', investment.user_id)
        .single();

      const newReturns = (profile?.investment_returns || 0) + dailyReturn;

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ investment_returns: newReturns })
        .eq('id', investment.user_id);

      if (updateError) {
        console.error(`Error updating profile ${investment.user_id}:`, updateError);
        continue;
      }

      // Update investment total earned
      const { error: investmentError } = await supabase
        .from('user_investments')
        .update({ total_earned: (investment.total_earned || 0) + dailyReturn })
        .eq('id', investment.id);

      if (investmentError) {
        console.error(`Error updating investment ${investment.id}:`, investmentError);
        continue;
      }

      // Create transaction record
      const { error: txError } = await supabase
        .from('transactions')
        .insert({
          user_id: investment.user_id,
          type: 'investment_return',
          amount: dailyReturn,
          status: 'approved',
          reference_id: investment.id,
          admin_note: `Daily return (${dailyRate}%) from investment`
        });

      if (txError) {
        console.error(`Error creating transaction:`, txError);
      }

      processedCount++;
      totalCredited += dailyReturn;
    }

    // Check for expired investments and mark them inactive
    const { error: expireError } = await supabase
      .from('user_investments')
      .update({ is_active: false })
      .lt('end_date', new Date().toISOString())
      .eq('is_active', true);

    if (expireError) {
      console.error('Error expiring investments:', expireError);
    }

    console.log(`Processed ${processedCount} investments, credited $${totalCredited.toFixed(2)} total`);

    return new Response(
      JSON.stringify({
        success: true,
        processed: processedCount,
        totalCredited: totalCredited.toFixed(2),
        message: `Successfully processed ${processedCount} investments`
      }),
      { 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );

  } catch (error: any) {
    console.error('Error in process-daily-returns:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Unknown error' }),
      { 
        status: 500, 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );
  }
});
