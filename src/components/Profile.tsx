import React, { useEffect, useState, useRef } from "react";

// Type declaration for window.supabase
declare global {
  interface Window {
    supabase: any;
    initializeProfileOnboarding: (profileId?: string) => void;
  }
}

const ProfilePage: React.FC = () => {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState<any>({});
  const [uploading, setUploading] = useState(false);
  const [teamCode, setTeamCode] = useState("");
  const [teamMessage, setTeamMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Add this state for auth info
  const [authInfo, setAuthInfo] = useState<{
    email: string;
    provider: string;
  } | null>(null);

  const [userEmail, setUserEmail] = useState<string>("");

  // Logout function
  async function handleLogout() {
    try {
      if (window.supabase) {
        const { error } = await window.supabase.auth.signOut();
        if (error) {
          console.error("Logout error:", error);
          alert("Failed to logout. Please try again.");
        } else {
          console.log("Logged out successfully");
          // Redirect to home page or signup page
          window.location.href = "/";
        }
      }
    } catch (error) {
      console.error("Logout error:", error);
      alert("Failed to logout. Please try again.");
    }
  }

  // Move fetchProfile to top-level so it can be reused
  async function fetchProfile() {
    // Wait for supabase client to be available
    if (!window.supabase) {
      console.log("Waiting for Supabase client to load...");
      await new Promise((resolve) => {
        const checkSupabase = () => {
          if (window.supabase) {
            resolve(true);
          } else {
            setTimeout(checkSupabase, 100);
          }
        };
        checkSupabase();
      });
    }

    if (!userEmail && !profile?.id) {
      console.log("No userEmail or profile.id available, skipping fetch");
      setLoading(false);
      return;
    }

    console.log("Fetching profile for email:", userEmail);

    let query = window.supabase.from("hackathon_registrations").select("*");
    if (profile?.id) {
      query = query.eq("id", profile.id);
    } else {
      query = query.eq("email", userEmail);
    }
    const { data, error } = await query.single();

    if (error) {
      console.error("Error fetching registration:", error);
      setProfile(null);
      setForm({});
      setLoading(false);
      return;
    }

    if (!data) {
      console.log("No registration data found");
      setProfile(null);
      setForm({});
      setLoading(false);
      return;
    }

    console.log("Registration data:", data);
    console.log(
      "Profile picture URL from registration:",
      data.profile_picture_url
    );

    // Fetch user profile - handle case where profile doesn't exist yet
    let userProfile = null;
    try {
      const { data: profileData, error: userProfileError } =
        await window.supabase
          .from("user_profiles")
          .select("*")
          .eq("registration_id", data.id)
          .maybeSingle(); // Use maybeSingle instead of single to avoid error if no profile exists

      if (userProfileError) {
        console.error("Error fetching user profile:", userProfileError);
        // Continue without user profile data
      } else if (profileData) {
        console.log("User profile data:", profileData);
        userProfile = profileData;
      } else {
        console.log("No user profile found for registration_id:", data.id);
        // This is normal for new users who haven't completed onboarding
      }
    } catch (error) {
      console.error("Exception while fetching user profile:", error);
      // Continue without user profile data
    }

    const updatedProfile = { ...data, userProfile };
    console.log("Final profile state:", updatedProfile);

    setProfile(updatedProfile);
    setForm(updatedProfile);
    setLoading(false);
  }

  useEffect(() => {
    fetchProfile();
    // Listen for profile-updated event from onboarding modal
    function handleProfileUpdated() {
      fetchProfile();
    }
    window.addEventListener("profile-updated", handleProfileUpdated);
    // Get auth info (Supabase v2)
    (async () => {
      // Wait for supabase client to be available
      if (!window.supabase) {
        console.log("Waiting for Supabase client to load...");
        await new Promise((resolve) => {
          const checkSupabase = () => {
            if (window.supabase) {
              resolve(true);
            } else {
              setTimeout(checkSupabase, 100);
            }
          };
          checkSupabase();
        });
      }

      const {
        data: { session },
      } = await window.supabase.auth.getSession();
      if (session && session.user) {
        console.log("Current user session:", session.user);
        setAuthInfo({
          email: session.user.email,
          provider: session.user.app_metadata.provider,
        });
        setUserEmail(session.user.email); // Set the userEmail for profile fetching
      } else {
        console.log("No active session found");
      }
    })();
    return () => {
      window.removeEventListener("profile-updated", handleProfileUpdated);
    };
    // eslint-disable-next-line
  }, [userEmail]);

  async function saveProfile() {
    setLoading(true);
    console.log("Updating registration for id:", profile.id, form);
    const response = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/update-registration`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ id: profile.id, ...form }),
      }
    );
    const result = await response.json();
    console.log("Update result:", result.data, result.error);
    if (result.success && result.data && result.data.length > 0) {
      setProfile(result.data[0]);
    }
    setEditMode(false);
    setLoading(false);
    fetchProfile();
  }

  async function handlePictureUpload(e: React.ChangeEvent<HTMLInputElement>) {
    setUploading(true);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      // Get the current user session
      const {
        data: { session },
      } = await window.supabase.auth.getSession();
      if (!session) {
        throw new Error("No active session found");
      }

      const formData = new FormData();
      formData.append("file", file);
      formData.append("registration_id", profile.id);

      const response = await fetch(
        `${
          import.meta.env.VITE_SUPABASE_URL
        }/functions/v1/upload-profile-picture`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          body: formData,
        }
      );

      const result = await response.json();
      if (result.success) {
        console.log("Profile picture uploaded successfully");
        console.log("Upload result:", result);

        // Update the profile state immediately with the new URL
        setProfile((prevProfile: any) => ({
          ...prevProfile,
          profile_picture_url: result.url,
        }));

        // Also refresh the full profile data
        fetchProfile();
      } else {
        console.error("Upload failed:", result.error);
        alert("Failed to upload profile picture. Please try again.");
      }
    } catch (error) {
      console.error("Upload error:", error);
      alert("Failed to upload profile picture. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function joinTeam() {
    setTeamMessage("");
    try {
      // Get user session for proper authentication
      const {
        data: { session },
      } = await window.supabase.auth.getSession();
      if (!session) {
        setTeamMessage("Please log in to join a team");
        return;
      }

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/join-team`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            team_name: teamCode, // Using team name instead of team_code
          }),
        }
      );
      const result = await res.json();
      console.log("Join team response:", result);
      if (result.error) setTeamMessage("Failed to join team: " + result.error);
      else {
        setTeamMessage("Successfully joined team!");
        setTeamCode(""); // Clear the input
        // Refresh profile to show team info
        fetchProfile();
      }
    } catch (error) {
      console.error("Join team error:", error);
      setTeamMessage("Failed to join team. Please try again.");
    }
  }

  async function createTeam() {
    setTeamMessage("");
    try {
      // Get user session for proper authentication
      const {
        data: { session },
      } = await window.supabase.auth.getSession();
      if (!session) {
        setTeamMessage("Please log in to create a team");
        return;
      }

      // Prompt user for team name
      const teamName = prompt("Enter your team name:");
      if (!teamName || teamName.trim().length < 3) {
        setTeamMessage("Team name must be at least 3 characters long");
        return;
      }

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-team`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            team_name: teamName.trim(),
            description: "Team created via profile page",
            max_members: 4,
          }),
        }
      );
      const result = await res.json();
      console.log("Create team response:", result);
      if (result.error)
        setTeamMessage("Failed to create team: " + result.error);
      else {
        setTeamMessage("Team created successfully!");
        // Refresh profile to show team info
        fetchProfile();
      }
    } catch (error) {
      console.error("Create team error:", error);
      setTeamMessage("Failed to create team. Please try again.");
    }
  }

  return (
    <div className="container">
      {/* Add this block at the top */}
      {authInfo && (
        <div
          className="auth-info"
          style={{
            marginBottom: "1rem",
            background: "#f4f5ef",
            padding: "1rem",
            borderRadius: "8px",
          }}
        >
          <strong>Logged in as:</strong> {authInfo.email} <br />
          <strong>Login method:</strong>{" "}
          {authInfo.provider === "google" ? "Google" : "Email/Password"}
          <button
            onClick={handleLogout}
            style={{
              marginTop: "0.5rem",
              background: "#dc3545",
              color: "white",
              border: "none",
              padding: "0.5rem 1rem",
              borderRadius: "4px",
              cursor: "pointer",
              fontSize: "0.9rem",
            }}
          >
            🚪 Logout
          </button>
        </div>
      )}
      <h1>User Profile</h1>
      {loading ? (
        <p>Loading...</p>
      ) : profile ? (
        profile.payment_status !== "completed" ? (
          <p>Please complete payment to access your profile.</p>
        ) : (
          <>
            {/* Profile Picture Upload */}
            <div className="profile-field">
              <label>Profile Picture:</label>
              <img
                src={
                  profile.userProfile?.profile_picture_url ||
                  profile.profile_picture_url ||
                  "/default-avatar.png"
                }
                alt="Profile"
                className="profile-pic"
              />
              <input
                type="file"
                ref={fileInputRef}
                onChange={handlePictureUpload}
                disabled={uploading}
              />
              {uploading && <span>Uploading...</span>}
            </div>
            {/* Editable Profile Fields */}
            {editMode ? (
              <>
                <div className="profile-field">
                  <label>Name:</label>{" "}
                  <input
                    value={form.name ?? ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="profile-field">
                  <label>Email:</label>{" "}
                  <input value={profile.email ?? ""} disabled />
                </div>
                <div className="profile-field">
                  <label>Phone:</label>{" "}
                  <input
                    value={form.phone ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                  />
                </div>
                <div className="profile-field">
                  <label>Motivation:</label>{" "}
                  <textarea
                    value={form.motivation ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, motivation: e.target.value })
                    }
                  />
                </div>
                <button onClick={saveProfile}>Save</button>
                <button onClick={() => setEditMode(false)}>Cancel</button>
              </>
            ) : (
              <>
                <div className="profile-field">
                  <label>Name:</label>{" "}
                  {profile.userProfile
                    ? `${profile.userProfile.first_name} ${profile.userProfile.last_name}`
                    : profile.name}
                </div>
                <div className="profile-field">
                  <label>Email:</label> {profile.email}
                </div>
                <div className="profile-field">
                  <label>Phone:</label> {profile.phone}
                </div>
                <div className="profile-field">
                  <label>Experience Level:</label> {profile.experience_level}
                </div>
                <div className="profile-field">
                  <label>Tracks Interested:</label>{" "}
                  {profile.tracks_interested?.join(", ")}
                </div>
                <div className="profile-field">
                  <label>Motivation:</label> {profile.motivation}
                </div>
                <div className="profile-field">
                  <label>Registration Type:</label> {profile.registration_type}
                </div>
                <div className="profile-field">
                  <label>Payment Status:</label> {profile.payment_status}
                </div>
                <div className="profile-field">
                  <label>Profile Completed:</label>{" "}
                  {profile.profile_completed ? "Yes" : "No"}
                </div>
                {!profile.userProfile && (
                  <div
                    style={{
                      background: "#ff6b6b",
                      color: "white",
                      padding: "1rem",
                      borderRadius: "8px",
                      marginBottom: "1rem",
                    }}
                  >
                    <strong>⚠️ Profile Incomplete</strong>
                    <br />
                    You need to complete your detailed profile to access all
                    features.
                  </div>
                )}
                <button onClick={() => setEditMode(true)}>Edit Profile</button>
                <button
                  onClick={() => {
                    if (window.initializeProfileOnboarding && profile.id) {
                      window.initializeProfileOnboarding(profile.id);
                    }
                  }}
                >
                  {profile.userProfile
                    ? "Edit Full Profile"
                    : "Complete Profile"}
                </button>
              </>
            )}
            {/* Team Join/Create */}
            <div className="team-section">
              {profile.userProfile?.team_id ? (
                // User is already in a team
                <div>
                  <h3>🏆 Current Team</h3>
                  <div
                    style={{
                      background: "rgba(76, 175, 80, 0.1)",
                      border: "1px solid rgba(76, 175, 80, 0.3)",
                      borderRadius: "8px",
                      padding: "1rem",
                      marginBottom: "1rem",
                    }}
                  >
                    <p>
                      <strong>Status:</strong> You are already in a team!
                    </p>
                    <a
                      href="/team-dashboard"
                      className="btn btn-primary"
                      style={{
                        textDecoration: "none",
                        display: "inline-block",
                        marginTop: "0.5rem",
                      }}
                    >
                      🏆 Go to Team Dashboard
                    </a>
                  </div>
                </div>
              ) : (
                // User is not in a team - show join/create options
                <div>
                  <label>Join a Team:</label>
                  <input
                    value={teamCode}
                    onChange={(e) => setTeamCode(e.target.value)}
                    placeholder="Enter team name"
                  />
                  <button onClick={joinTeam}>Join Team</button>
                  <button onClick={createTeam}>Create Team</button>
                  {teamMessage && <div>{teamMessage}</div>}
                </div>
              )}

              {/* Profile Completion Notice */}
              {!profile.userProfile?.profile_completed && (
                <div
                  style={{
                    marginTop: "1rem",
                    padding: "1rem",
                    background: "rgba(255, 193, 7, 0.1)",
                    border: "1px solid rgba(255, 193, 7, 0.3)",
                    borderRadius: "8px",
                    color: "#ffc107",
                  }}
                >
                  <strong>💡 Tip:</strong> Complete your profile to unlock all
                  team features and improve your team experience!
                </div>
              )}
            </div>
          </>
        )
      ) : (
        <p>No profile found. Please register or log in.</p>
      )}
    </div>
  );
};

export default ProfilePage;
