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
    const { payment_intent_id, registration_id } = await req.json();

    // Initialize Stripe
    const stripe = new (await import("npm:stripe@14")).default(
      Deno.env.get("STRIPE_SECRET_KEY") ?? "",
      {
        apiVersion: "2023-10-16",
      }
    );

    // Retrieve payment intent to verify status
    const paymentIntent = await stripe.paymentIntents.retrieve(
      payment_intent_id
    );

    if (paymentIntent.status !== "succeeded") {
      throw new Error("Payment not completed");
    }

    // Initialize Supabase
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Extract tax information from payment intent metadata
    const subtotal = parseFloat(paymentIntent.metadata.subtotal || "10.00");
    const taxAmount = parseFloat(paymentIntent.metadata.tax_amount || "0.66");
    const totalAmount = parseFloat(
      paymentIntent.metadata.total_amount || "10.66"
    );

    // Update registration with payment information including tax details
    const { data, error } = await supabase
      .from("hackathon_registrations")
      .update({
        payment_status: "completed",
        payment_intent_id: payment_intent_id,
        stripe_customer_id: paymentIntent.customer ?? null,
        amount_paid: totalAmount,
        subtotal_amount: subtotal,
        tax_amount: taxAmount,
        updated_at: new Date().toISOString(),
        profile_completed: false,
      })
      .eq("id", registration_id)
      .select();

    if (error) {
      throw error;
    }

    return new Response(
      JSON.stringify({
        success: true,
        registration: data[0],
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error confirming payment:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
