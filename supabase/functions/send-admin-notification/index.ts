import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("Resend_api_key");
const adminEmail = Deno.env.get("Admin_email");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NotificationRequest {
  type: "visit" | "deposit" | "withdrawal" | "welcome" | "chat_message";
  data: {
    userEmail?: string;
    userName?: string;
    amount?: number;
    network?: string;
    walletAddress?: string;
    page?: string;
    language?: string;
    timestamp?: string;
    message?: string;
    location?: string;
    country?: string;
    city?: string;
  };
}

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
    if (!adminEmail) {
      throw new Error("Admin email not configured");
    }

    if (!RESEND_API_KEY) {
      throw new Error("Resend API key not configured");
    }

    const { type, data }: NotificationRequest = await req.json();
    const timestamp = data.timestamp || new Date().toLocaleString();

    let subject = "";
    let html = "";

    switch (type) {
      case "visit":
        subject = "🌐 New Visitor on Vortek Capital";
        html = `
          <div style="font-family: Arial, sans-serif; padding: 20px; background: #1a1a1a; color: #fff;">
            <h2 style="color: #f59e0b;">🌐 New Visitor Alert</h2>
            <p>A new visitor has accessed Vortek Capital</p>
            <div style="background: #2a2a2a; padding: 15px; border-radius: 8px; margin: 20px 0;">
              <p><strong>Time:</strong> ${timestamp}</p>
              <p><strong>Page:</strong> ${data.page || "Dashboard"}</p>
              <p><strong>Language:</strong> ${data.language || "Unknown"}</p>
            </div>
            <p style="color: #888; font-size: 12px;">Vortek Capital Notifications</p>
          </div>
        `;
        break;

      case "deposit":
        subject = `💰 New Deposit Request - $${data.amount}`;
        html = `
          <div style="font-family: Arial, sans-serif; padding: 20px; background: #1a1a1a; color: #fff;">
            <h2 style="color: #22c55e;">💰 New Deposit Request</h2>
            <p>A user has submitted a deposit request</p>
            <div style="background: #2a2a2a; padding: 15px; border-radius: 8px; margin: 20px 0;">
              <p><strong>User:</strong> ${data.userName || "N/A"} (${data.userEmail || "N/A"})</p>
              <p><strong>Amount:</strong> <span style="color: #22c55e; font-size: 24px;">$${data.amount}</span></p>
              <p><strong>Network:</strong> ${data.network || "BEP20"}</p>
              <p><strong>Time:</strong> ${timestamp}</p>
              <p><strong>Status:</strong> <span style="color: #f59e0b;">Pending Review</span></p>
            </div>
            <p style="color: #888; font-size: 12px;">Vortek Capital Notifications</p>
          </div>
        `;
        break;

      case "withdrawal":
        subject = `💸 New Withdrawal Request - $${data.amount}`;
        html = `
          <div style="font-family: Arial, sans-serif; padding: 20px; background: #1a1a1a; color: #fff;">
            <h2 style="color: #ef4444;">💸 New Withdrawal Request</h2>
            <p>A user has requested a withdrawal</p>
            <div style="background: #2a2a2a; padding: 15px; border-radius: 8px; margin: 20px 0;">
              <p><strong>User:</strong> ${data.userName || "N/A"} (${data.userEmail || "N/A"})</p>
              <p><strong>Amount:</strong> <span style="color: #ef4444; font-size: 24px;">$${data.amount}</span></p>
              <p><strong>Wallet:</strong> <code style="background: #333; padding: 2px 6px; border-radius: 4px;">${data.walletAddress}</code></p>
              <p><strong>Network:</strong> ${data.network || "N/A"}</p>
              <p><strong>Time:</strong> ${timestamp}</p>
              <p><strong>Status:</strong> <span style="color: #f59e0b;">Pending Approval</span></p>
            </div>
            <p style="color: #888; font-size: 12px;">Vortek Capital Notifications</p>
          </div>
        `;
        break;

      case "chat_message":
        subject = `💬 New Chat Message from ${data.userName || data.userEmail}`;
        html = `
          <div style="font-family: Arial, sans-serif; padding: 20px; background: #1a1a1a; color: #fff;">
            <h2 style="color: #3b82f6;">💬 New Support Message</h2>
            <p>A user has sent you a message</p>
            <div style="background: #2a2a2a; padding: 15px; border-radius: 8px; margin: 20px 0;">
              <p><strong>User:</strong> ${data.userName || "N/A"} (${data.userEmail || "N/A"})</p>
              <p><strong>Message:</strong></p>
              <div style="background: #333; padding: 12px; border-radius: 6px; border-left: 3px solid #3b82f6; margin: 10px 0;">
                ${data.message || "No message content"}
              </div>
              <p><strong>Time:</strong> ${timestamp}</p>
              ${data.location || data.country || data.city ? `
                <p><strong>Location:</strong> ${[data.city, data.country, data.location].filter(Boolean).join(", ")}</p>
              ` : ""}
            </div>
            <p style="color: #888; font-size: 12px;">Vortek Capital Notifications</p>
          </div>
        `;
        break;

      case "welcome":
        if (!data.userEmail) {
          throw new Error("User email required for welcome email");
        }
        
        // Send welcome email to new user
        const welcomeResponse = await sendEmail(
          [data.userEmail],
          "🎉 Welcome to Vortek Capital!",
          `
            <div style="font-family: Arial, sans-serif; padding: 20px; background: #1a1a1a; color: #fff;">
              <h1 style="color: #f59e0b;">Welcome to Vortek Capital!</h1>
              <p>Hi ${data.userName || "Investor"},</p>
              <p>Thank you for joining Vortek Capital! We're excited to have you as part of our growing community of investors.</p>
              <div style="background: #2a2a2a; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h3 style="color: #f59e0b;">Getting Started:</h3>
                <ul style="padding-left: 20px;">
                  <li>Make your first deposit to start investing</li>
                  <li>Browse our investment plans</li>
                  <li>Share your referral code to earn bonuses</li>
                </ul>
              </div>
              <p>If you have any questions, our support team is here to help through the chat on our website.</p>
              <p><strong>⚠️ Important:</strong> Our ONLY official support is through our website. We do not have support on Telegram, WhatsApp, or any other platform.</p>
              <p style="margin-top: 30px;">Best regards,<br>The Vortek Capital Team</p>
              <p style="color: #888; font-size: 12px; margin-top: 40px;">This email was sent to ${data.userEmail}</p>
            </div>
          `
        );

        // Also notify admin about new signup
        await sendEmail(
          [adminEmail],
          `🎉 New Member Signup - ${data.userName}`,
          `
            <div style="font-family: Arial, sans-serif; padding: 20px; background: #1a1a1a; color: #fff;">
              <h2 style="color: #22c55e;">🎉 New Member Signup!</h2>
              <p>A new user has joined Vortek Capital</p>
              <div style="background: #2a2a2a; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <p><strong>Name:</strong> ${data.userName}</p>
                <p><strong>Email:</strong> ${data.userEmail}</p>
                <p><strong>Time:</strong> ${timestamp}</p>
              </div>
              <p style="color: #888; font-size: 12px;">Vortek Capital Notifications</p>
            </div>
          `
        );

        return new Response(JSON.stringify({ success: true, welcomeResponse }), {
          status: 200,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });

      default:
        throw new Error("Invalid notification type");
    }

    // Send admin notification for visit/deposit/withdrawal
    const emailResponse = await sendEmail([adminEmail], subject, html);

    console.log("Email sent:", emailResponse);

    return new Response(JSON.stringify({ success: true, emailResponse }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error sending notification:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
