// Direct API test for welcome email
async function testEmailDirect() {
  try {
    console.log("Testing welcome email...");

    const response = await fetch(
      "https://rnwgojmxlvgrtnozxmlc.supabase.co/functions/v1/send-welcome-email",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_email: "your-email@example.com", // Replace with your email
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

    if (result.success) {
      console.log("✅ Email sent successfully!");
      console.log("Message ID:", result.messageId);
    } else {
      console.log("❌ Email failed:", result.error);
    }
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

testEmailDirect();
