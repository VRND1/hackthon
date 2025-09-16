/// <reference types="https://esm.sh/@supabase/functions-js" />
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface WelcomeEmailRequest {
  user_email: string;
  user_name: string;
  team_name?: string;
  hackathon_name?: string;
  event_date?: string;
  discord_link?: string;
}

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Allow all origins for this function
  const responseHeaders = {
    ...corsHeaders,
    "Content-Type": "application/json",
  };

  try {
    const {
      user_email,
      user_name,
      team_name,
      hackathon_name,
      event_date,
      discord_link,
    }: WelcomeEmailRequest = await req.json();

    // Validate required fields
    if (!user_email || !user_name) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: user_email and user_name",
        }),
        {
          status: 400,
          headers: responseHeaders,
        }
      );
    }

    // Get Resend API key from environment
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      console.error("RESEND_API_KEY not found in environment variables");
      return new Response(
        JSON.stringify({ error: "Email service not configured" }),
        {
          status: 500,
          headers: responseHeaders,
        }
      );
    }

    // Default values
    const hackathonName = hackathon_name || "Data Hackathon 2024";
    const eventDate = event_date || "February 15-17, 2024";
    const discordLink = discord_link || "https://discord.gg/your-hackathon";

    // Create email HTML
    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Welcome to ${hackathonName}!</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f8f9fa;
          }
          .container {
            background: white;
            border-radius: 12px;
            padding: 40px;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          }
          .header {
            text-align: center;
            margin-bottom: 30px;
          }
          .logo {
            width: 80px;
            height: 80px;
            margin: 0 auto 20px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 24px;
            font-weight: bold;
          }
          h1 {
            color: #2d3748;
            margin: 0;
            font-size: 28px;
          }
          .subtitle {
            color: #718096;
            margin: 10px 0 0;
            font-size: 16px;
          }
          .content {
            margin: 30px 0;
          }
          .highlight-box {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 25px;
            border-radius: 8px;
            margin: 25px 0;
            text-align: center;
          }
          .highlight-box h2 {
            margin: 0 0 10px;
            font-size: 22px;
          }
          .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin: 25px 0;
          }
          .info-item {
            background: #f7fafc;
            padding: 20px;
            border-radius: 8px;
            border-left: 4px solid #667eea;
          }
          .info-item h3 {
            margin: 0 0 8px;
            color: #2d3748;
            font-size: 16px;
          }
          .info-item p {
            margin: 0;
            color: #4a5568;
            font-size: 14px;
          }
          .cta-button {
            display: inline-block;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 15px 30px;
            text-decoration: none;
            border-radius: 8px;
            font-weight: 600;
            margin: 20px 0;
            transition: transform 0.2s;
          }
          .cta-button:hover {
            transform: translateY(-2px);
          }
          .footer {
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px solid #e2e8f0;
            text-align: center;
            color: #718096;
            font-size: 14px;
          }
          .social-links {
            margin: 20px 0;
          }
          .social-links a {
            color: #667eea;
            text-decoration: none;
            margin: 0 10px;
          }
          @media (max-width: 600px) {
            .info-grid {
              grid-template-columns: 1fr;
            }
            .container {
              padding: 20px;
            }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="logo">🚀</div>
            <h1>Welcome to ${hackathonName}!</h1>
            <p class="subtitle">You're all set to build something amazing</p>
          </div>
          
          <div class="content">
            <p>Hi <strong>${user_name}</strong>,</p>
            
            <p>Congratulations! Your registration for <strong>${hackathonName}</strong> has been successfully completed. We're thrilled to have you join our community of innovators and creators.</p>
            
            ${
              team_name
                ? `
            <div class="highlight-box">
              <h2>🎯 Team: ${team_name}</h2>
              <p>You're now part of an amazing team ready to tackle the challenges ahead!</p>
            </div>
            `
                : ""
            }
            
            <div class="info-grid">
              <div class="info-item">
                <h3>📅 Event Date</h3>
                <p>${eventDate}</p>
              </div>
              <div class="info-item">
                <h3>🏆 Prizes</h3>
                <p>Exciting rewards await the winners!</p>
              </div>
              <div class="info-item">
                <h3>👥 Community</h3>
                <p>Connect with fellow participants</p>
              </div>
              <div class="info-item">
                <h3>💡 Innovation</h3>
                <p>Build the next big thing</p>
              </div>
            </div>
            
            <p>Here's what happens next:</p>
            <ul>
              <li>📋 Check your team dashboard for updates and resources</li>
              <li>💬 Join our community discussions</li>
              <li>📚 Review the hackathon guidelines and judging criteria</li>
              <li>🚀 Start brainstorming your project ideas</li>
            </ul>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${discordLink}" class="cta-button">Join Discord Community</a>
            </div>
            
            <p>If you have any questions or need assistance, don't hesitate to reach out to our support team. We're here to help you succeed!</p>
            
            <p>Good luck, and may the best team win! 🏆</p>
            
            <p>Best regards,<br>
            <strong>The ${hackathonName} Team</strong></p>
          </div>
          
          <div class="footer">
            <div class="social-links">
              <a href="#">Website</a> |
              <a href="#">Twitter</a> |
              <a href="#">LinkedIn</a>
            </div>
            <p>This email was sent because you registered for ${hackathonName}.<br>
            If you have any questions, please contact our support team.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    // Send email via Resend API
    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Hackathon Team <noreply@resend.dev>", // Use Resend's default testing sender
        to: [user_email],
        subject: `🎉 Welcome to ${hackathonName}! You're all set to build something amazing`,
        html: emailHtml,
      }),
    });

    if (!resendResponse.ok) {
      const errorData = await resendResponse.text();
      console.error("Resend API error:", errorData);
      return new Response(
        JSON.stringify({ error: "Failed to send email", details: errorData }),
        {
          status: 500,
          headers: responseHeaders,
        }
      );
    }

    const resendData = await resendResponse.json();
    console.log("Email sent successfully:", resendData);

    return new Response(
      JSON.stringify({
        success: true,
        messageId: resendData.id,
        message: "Welcome email sent successfully",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in send-welcome-email function:", error);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        details: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
