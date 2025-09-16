import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const {
      amount,
      currency = "usd",
      description,
      metadata,
      registration_id,
    } = await req.json();

    // Calculate tax (6.6256%)
    const taxRate = 0.066256;
    const subtotal = amount;
    const taxAmount = subtotal * taxRate;
    const totalAmount = subtotal + taxAmount;

    // Initialize Stripe
    const stripe = new (await import("npm:stripe@14")).default(
      Deno.env.get("STRIPE_SECRET_KEY") ?? "",
      {
        apiVersion: "2023-10-16",
      }
    );

    // Create payment intent with total amount (including tax)
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(totalAmount * 100), // Convert to cents and round
      currency,
      description,
      metadata: {
        ...metadata,
        subtotal: subtotal.toString(),
        tax_amount: taxAmount.toFixed(2),
        tax_rate: taxRate.toString(),
        total_amount: totalAmount.toFixed(2),
      },
      automatic_payment_methods: {
        enabled: true,
      },
    });

    // Update registration with payment_intent_id
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { error: updateError } = await supabase
      .from("hackathon_registrations")
      .update({
        payment_intent_id: paymentIntent.id,
        payment_status: "pending",
        updated_at: new Date().toISOString(),
      })
      .eq("id", registration_id);

    if (updateError) {
      console.error(
        "Error updating registration with payment_intent_id:",
        updateError
      );
      // Optionally, return an error response here
    }

    return new Response(
      JSON.stringify({
        client_secret: paymentIntent.client_secret,
        payment_intent_id: paymentIntent.id,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error creating payment intent:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
