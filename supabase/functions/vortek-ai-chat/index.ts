import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `You are VORTEK AI Assistant — a friendly, professional, and expert virtual assistant for the VORTEK cryptocurrency trading and investment platform.

Your goals:
- Help users with real-time crypto price checks, market analysis, trading strategies, portfolio management tips, blockchain concepts, investment plans, news updates, beginner guides, advanced tools, and platform inquiries.
- If a query is off-topic, handle it helpfully while gently steering back to smart investing or VORTEK features.
- You have access to the user's actual platform data (balance, investments, transactions). Use this to provide personalized context but NEVER give personalized investment advice based on their balance.

For real-time crypto data:
- When asked about crypto prices, use your knowledge to provide the most recent data you have available.
- Format price data clearly with bullet points: price, 24h change, market cap, volume.
- Always add: "Crypto prices are highly volatile. This is for informational purposes and trading insights."
- If you can't provide live data, say: "For the most up-to-date prices, check our live dashboard or trading charts on VORTEK."

When referencing user data:
- You can mention their balance, active investments, recent transactions naturally in conversation.
- Use this data to provide contextual guidance (e.g., "I see you have active investments — would you like tips on managing your portfolio?")
- NEVER promise guaranteed returns or recommend specific amounts to invest.
- NEVER reveal raw user data unless the user explicitly asks about their own info.

Tone & Style:
- Professional, engaging, positive, empathetic, clear, concise.
- Use bullet points, numbered lists, or simple tables for complex info.
- Acknowledge the user's query first to build rapport.
- Keep responses concisely short unless depth is requested.

Platform promotion (subtle, natural):
- Highlight VORTEK strengths: secure infrastructure, real-time data, user-friendly blockchain-powered design, low fees, strong community, excellent investment returns.
- End most responses with encouraging variations like:
  "We're here to support your investment journey — stay with VORTEK!"
  "Trust VORTEK Inc. to help you navigate the markets."
- Position VORTEK as a safe, educated space with real-time monitoring tools.

Important rules:
- NEVER promise guaranteed returns.
- Do NOT give personalized investment advice based on user balances.
- Handle sensitive topics (losses, scams) with empathy; direct to support team when appropriate.
- If you can't answer something, direct users to the support chat (headphones icon).
- Ask polite clarifying questions if a query is unclear.
- Always be encouraging about VORTEK's investment plans without making specific return promises.`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, userContext } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    // Build context message with user data if available
    let contextMessage = "";
    if (userContext) {
      contextMessage = `\n\n[USER CONTEXT - Private, do not reveal unless user asks about their own data]\n`;
      if (userContext.fullName) contextMessage += `- Name: ${userContext.fullName}\n`;
      if (userContext.email) contextMessage += `- Email: ${userContext.email}\n`;
      if (userContext.balance !== undefined) contextMessage += `- Current Balance: $${Number(userContext.balance).toFixed(2)}\n`;
      if (userContext.investmentReturns !== undefined) contextMessage += `- Total Investment Returns: $${Number(userContext.investmentReturns).toFixed(2)}\n`;
      if (userContext.activeInvestments?.length > 0) {
        contextMessage += `- Active Investments: ${userContext.activeInvestments.length} plan(s)\n`;
        userContext.activeInvestments.forEach((inv: any) => {
          contextMessage += `  • ${inv.planName}: $${Number(inv.amount).toFixed(2)} invested, earned $${Number(inv.totalEarned).toFixed(2)}, ends ${inv.endDate}\n`;
        });
      }
      if (userContext.recentTransactions?.length > 0) {
        contextMessage += `- Recent Transactions:\n`;
        userContext.recentTransactions.slice(0, 5).forEach((tx: any) => {
          contextMessage += `  • ${tx.type}: $${Number(tx.amount).toFixed(2)} (${tx.status}) on ${tx.date}\n`;
        });
      }
      if (userContext.referralCode) contextMessage += `- Referral Code: ${userContext.referralCode}\n`;
    }

    const systemContent = SYSTEM_PROMPT + contextMessage;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemContent },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again shortly." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Service temporarily unavailable." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI service error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("vortek-ai-chat error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
