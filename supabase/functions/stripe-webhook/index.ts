// supabase/functions/stripe-webhook/index.ts
import { serve } from "https://deno.land/std@0.181.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const STRIPE_SECRET = Deno.env.get("STRIPE_SECRET_KEY");
const STRIPE_WEBHOOK_SECRET = Deno.env.get("STRIPE_WEBHOOK_SECRET");

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  let sig = req.headers.get("stripe-signature");
  let body = await req.text();
  let event;

  try {
    // Dynamically import Stripe
    const Stripe = (await import("npm:stripe@14")).default;
    const stripe = new Stripe(STRIPE_SECRET, { apiVersion: "2023-10-16" });

    if (!STRIPE_WEBHOOK_SECRET) {
      throw new Error("Missing STRIPE_WEBHOOK_SECRET env var");
    }

    // Verify the event signature
    event = stripe.webhooks.constructEvent(body, sig, STRIPE_WEBHOOK_SECRET);
    console.log("Verified Stripe event:", event.type);
  } catch (err) {
    console.error(
      "Stripe webhook signature verification failed or error:",
      err
    );
    return new Response("Webhook signature verification failed", {
      status: 400,
    });
  }

  // Initialize Supabase client
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  // Handle payment_intent.succeeded
  if (event.type === "payment_intent.succeeded") {
    const paymentIntent = event.data.object;
    console.log("Payment succeeded:", paymentIntent.id);

    try {
      // Update registration with payment information
      const { data, error } = await supabase
        .from("hackathon_registrations")
        .update({
          payment_status: "completed",
          payment_intent_id: paymentIntent.id,
          stripe_customer_id: paymentIntent.customer ?? null,
          amount_paid: paymentIntent.amount / 100, // Convert from cents
          updated_at: new Date().toISOString(),
        })
        .eq("payment_intent_id", paymentIntent.id)
        .select();

      if (error) {
        console.error("Error updating registration:", error);
        throw error;
      }

      console.log("Registration updated successfully:", data);
    } catch (error) {
      console.error("Error processing payment success:", error);
      return new Response("Error processing payment", { status: 500 });
    }
  }

  // Handle payment_intent.payment_failed
  if (event.type === "payment_intent.payment_failed") {
    const paymentIntent = event.data.object;
    console.log("Payment failed:", paymentIntent.id);

    try {
      // Update registration with failed status
      const { data, error } = await supabase
        .from("hackathon_registrations")
        .update({
          payment_status: "failed",
          payment_intent_id: paymentIntent.id,
          updated_at: new Date().toISOString(),
        })
        .eq("payment_intent_id", paymentIntent.id)
        .select();

      if (error) {
        console.error("Error updating registration:", error);
        throw error;
      }

      console.log("Registration updated with failed status:", data);
    } catch (error) {
      console.error("Error processing payment failure:", error);
      return new Response("Error processing payment failure", { status: 500 });
    }
  }

  return new Response("Webhook received", { status: 200 });
});
