/// <reference types="https://esm.sh/@supabase/functions-js" />
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const team_id = url.searchParams.get("team_id");
    const limit = parseInt(url.searchParams.get("limit") || "50");
    const offset = parseInt(url.searchParams.get("offset") || "0");

    // Validate required fields
    if (!team_id) {
      throw new Error("Team ID is required");
    }

    // Get the authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Authorization header is required");
    }

    // Initialize Supabase with user's JWT token
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: {
            Authorization: authHeader,
          },
        },
      }
    );

    // Get the current user's profile
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      throw new Error("User not authenticated");
    }

    const { data: userProfile, error: profileError } = await supabase
      .from("user_profiles")
      .select("id, team_id")
      .eq("user_id", user.id)
      .single();

    if (profileError || !userProfile) {
      throw new Error("User profile not found");
    }

    // Verify user is a member of the team
    if (userProfile.team_id !== team_id) {
      throw new Error("User is not a member of this team");
    }

    // Get chat messages
    const { data: chatMessages, error: messagesError } = await supabase
      .from("team_chat_messages")
      .select(
        `
        id,
        team_id,
        message,
        message_type,
        file_url,
        file_name,
        is_edited,
        edited_at,
        created_at,
        updated_at,
        sender_user_profile_id,
        user_profiles!inner(
          first_name,
          last_name,
          profile_picture_url
        )
      `
      )
      .eq("team_id", team_id)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (messagesError) {
      throw messagesError;
    }

    // Format the response
    const formattedMessages = chatMessages.map((msg) => ({
      id: msg.id,
      team_id: msg.team_id,
      message: msg.message,
      message_type: msg.message_type,
      file_url: msg.file_url,
      file_name: msg.file_name,
      is_edited: msg.is_edited,
      edited_at: msg.edited_at,
      created_at: msg.created_at,
      updated_at: msg.updated_at,
      sender_name: `${msg.user_profiles.first_name} ${msg.user_profiles.last_name}`,
      sender_profile_id: msg.sender_user_profile_id,
      sender_avatar: msg.user_profiles.profile_picture_url,
    }));

    // Get total count for pagination
    const { count, error: countError } = await supabase
      .from("team_chat_messages")
      .select("*", { count: "exact", head: true })
      .eq("team_id", team_id);

    if (countError) {
      console.error("Error getting message count:", countError);
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: formattedMessages.reverse(), // Reverse to show oldest first
        pagination: {
          total: count || 0,
          limit: limit,
          offset: offset,
          has_more: (count || 0) > offset + limit,
        },
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error getting chat messages:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      }
    );
  }
});
