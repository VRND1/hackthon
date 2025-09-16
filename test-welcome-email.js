// Test script for welcome email functionality
async function testWelcomeEmail() {
  try {
    const response = await fetch(
      "https://rnwgojmxlvgrtnozxmlc.supabase.co/functions/v1/send-welcome-email",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization:
            "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJud2dvam14bHZncnRub3p4bWxjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzgzNTc0MDAsImV4cCI6MjA1MzkzMzQwMH0.8Q7Q7Q7Q7Q7Q7Q7Q7Q7Q7Q7Q7Q7Q7Q7Q7Q7Q7Q7Q7Q",
        },
        body: JSON.stringify({
          user_email: "your-email@example.com", // Replace with your actual email for testing
          user_name: "Test User",
          team_name: "Test Team",
          hackathon_name: "DataAnalyzer Pro Hackathon 2025",
          event_date: "February 15-17, 2025",
          discord_link: "https://discord.gg/data-hackathon-2025",
        }),
      }
    );

    const result = await response.json();
    console.log("Email test result:", result);
  } catch (error) {
    console.error("Error testing email:", error);
  }
}

testWelcomeEmail();
