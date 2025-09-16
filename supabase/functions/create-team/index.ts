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
    const { team_name, description, max_members = 4 } = await req.json();

    // Get user from auth header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Authorization header required");
    }

    // Initialize Supabase
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Get user profile
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(authHeader.replace("Bearer ", ""));

    if (authError || !user) {
      throw new Error("Invalid authentication");
    }

    // Get user profile
    let { data: userProfile, error: profileError } = await supabase
      .from("user_profiles")
      .select("id, team_id, profile_completed, first_name, last_name, user_id")
      .eq("user_id", user.id)
      .single();

    // If user profile doesn't exist, check if they have a registration
    if (profileError || !userProfile) {
      // Also check if there's a profile with null user_id for this email
      const { data: existingProfile, error: existingError } = await supabase
        .from("user_profiles")
        .select(
          "id, team_id, profile_completed, first_name, last_name, user_id"
        )
        .eq(
          "registration_id",
          (
            await supabase
              .from("hackathon_registrations")
              .select("id")
              .eq("email", user.email)
              .single()
          ).data?.id
        )
        .single();

      if (existingProfile && !existingProfile.user_id) {
        // Update the existing profile with the user_id
        const { data: updatedProfile, error: updateError } = await supabase
          .from("user_profiles")
          .update({ user_id: user.id })
          .eq("id", existingProfile.id)
          .select(
            "id, team_id, profile_completed, first_name, last_name, user_id"
          )
          .single();

        if (updateError) {
          console.error("Error updating user profile:", updateError);
          throw new Error(
            `Failed to update user profile: ${updateError.message}`
          );
        }

        userProfile = updatedProfile;
      } else {
        // No existing profile found, create a new one
        const { data: registration, error: regError } = await supabase
          .from("hackathon_registrations")
          .select("id, name, email, payment_status")
          .eq("email", user.email)
          .single();

        if (regError || !registration) {
          throw new Error(
            "Registration not found. Please register for the hackathon first."
          );
        }

        if (registration.payment_status !== "completed") {
          throw new Error("Payment must be completed before creating a team");
        }

        // Create a basic user profile for team creation
        const profileData = {
          registration_id: registration.id,
          user_id: user.id,
          first_name: registration.name?.split(" ")[0] || "",
          last_name: registration.name?.split(" ").slice(1).join(" ") || "",
          profile_completed: false,
        };

        // Try to insert without RLS first
        const { data: newProfile, error: createError } = await supabase
          .from("user_profiles")
          .insert([profileData])
          .select("id, team_id, profile_completed, first_name, last_name")
          .single();

        if (createError) {
          console.error("Error creating user profile:", createError);

          // If RLS is the issue, try a different approach
          if (
            createError.message.includes("policy") ||
            createError.message.includes("RLS")
          ) {
            // Create a minimal profile with service role
            const serviceSupabase = createClient(
              Deno.env.get("SUPABASE_URL") ?? "",
              Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
            );

            const { data: serviceProfile, error: serviceError } =
              await serviceSupabase
                .from("user_profiles")
                .insert([profileData])
                .select("id, team_id, profile_completed, first_name, last_name")
                .single();

            if (serviceError || !serviceProfile) {
              throw new Error(
                `Failed to create user profile with service role: ${
                  serviceError?.message || "Unknown error"
                }`
              );
            }

            userProfile = serviceProfile;
          } else {
            throw new Error(
              `Failed to create user profile: ${createError.message}`
            );
          }
        } else if (!newProfile) {
          throw new Error("Failed to create user profile: No data returned");
        } else {
          // Use the newly created profile
          userProfile = newProfile;
        }
      }
    }

    // Validate user can create a team
    if (userProfile.team_id) {
      throw new Error("User is already in a team");
    }

    if (userProfile.team_id) {
      throw new Error("User is already in a team");
    }

    // Validate team name
    if (!team_name || team_name.trim().length < 3) {
      throw new Error("Team name must be at least 3 characters long");
    }

    if (team_name.length > 50) {
      throw new Error("Team name must be less than 50 characters");
    }

    // Validate max_members
    if (max_members < 1 || max_members > 6) {
      throw new Error("Team size must be between 1 and 6 members");
    }

    // Check if team name is already taken
    const { data: existingTeam } = await supabase
      .from("teams")
      .select("id")
      .eq("name", team_name.trim())
      .single();

    if (existingTeam) {
      throw new Error("Team name is already taken");
    }

    // Create the team
    const { data: team, error: teamError } = await supabase
      .from("teams")
      .insert([
        {
          name: team_name.trim(),
          description: description?.trim() || null,
          leader_user_profile_id: userProfile.id,
          max_members: max_members,
          is_open: true,
        },
      ])
      .select()
      .single();

    if (teamError) {
      throw teamError;
    }

    // Update the user's profile with the team_id
    const { error: updateError } = await supabase
      .from("user_profiles")
      .update({ team_id: team.id })
      .eq("id", userProfile.id);

    if (updateError) {
      console.error("Error updating user profile with team_id:", updateError);
      // Don't throw here, team was created successfully
    }

    // Get the complete team details
    const { data: teamDetails, error: detailsError } = await supabase
      .from("team_details")
      .select("*")
      .eq("id", team.id)
      .single();

    if (detailsError) {
      console.error("Error fetching team details:", detailsError);
      // Don't throw here, team was created successfully
    }

    return new Response(
      JSON.stringify({
        success: true,
        team: teamDetails || team,
        message: `Team "${team_name}" created successfully!`,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error creating team:", error);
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
