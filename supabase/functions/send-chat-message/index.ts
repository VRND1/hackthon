/// <reference types="https://esm.sh/@supabase/functions-js" />
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const {
      team_id,
      message,
      message_type = "text",
      file_url = null,
      file_name = null,
    } = await req.json();

    // Validate required fields
    if (!team_id || !message) {
      throw new Error("Team ID and message are required");
    }

    if (message.length > 2000) {
      throw new Error("Message too long (max 2000 characters)");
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

    // Insert the chat message
    const { data: chatMessage, error: insertError } = await supabase
      .from("team_chat_messages")
      .insert([
        {
          team_id: team_id,
          sender_user_profile_id: userProfile.id,
          message: message,
          message_type: message_type,
          file_url: file_url,
          file_name: file_name,
        },
      ])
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
      .single();

    if (insertError) {
      throw insertError;
    }

    // Format the response
    const formattedMessage = {
      id: chatMessage.id,
      team_id: chatMessage.team_id,
      message: chatMessage.message,
      message_type: chatMessage.message_type,
      file_url: chatMessage.file_url,
      file_name: chatMessage.file_name,
      is_edited: chatMessage.is_edited,
      edited_at: chatMessage.edited_at,
      created_at: chatMessage.created_at,
      updated_at: chatMessage.updated_at,
      sender_name: `${chatMessage.user_profiles.first_name} ${chatMessage.user_profiles.last_name}`,
      sender_profile_id: chatMessage.sender_user_profile_id,
      sender_avatar: chatMessage.user_profiles.profile_picture_url,
    };

    return new Response(
      JSON.stringify({
        success: true,
        message: "Chat message sent successfully",
        data: formattedMessage,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error sending chat message:", error);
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
