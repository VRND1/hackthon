/*
  # Team Chat System

  1. New Tables
    - `team_chat_messages`
      - `id` (uuid, primary key)
      - `team_id` (uuid, foreign key to teams)
      - `sender_user_profile_id` (uuid, foreign key to user_profiles)
      - `message` (text, required) - Chat message content
      - `message_type` (text, default 'text') - Type of message (text, file, image, etc.)
      - `file_url` (text, nullable) - URL for file attachments
      - `file_name` (text, nullable) - Original filename for attachments
      - `is_edited` (boolean, default false) - Whether message was edited
      - `edited_at` (timestamptz, nullable) - When message was last edited
      - `created_at` (timestamptz) - Message creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp

  2. Security
    - Enable RLS on `team_chat_messages` table
    - Add policies for team members to send/receive messages
    - Add indexes for performance optimization

  3. Features
    - Real-time messaging between team members
    - File attachment support
    - Message editing capabilities
    - Message history and pagination
    - Automatic cleanup of old messages (optional)
*/

-- Create team_chat_messages table
CREATE TABLE IF NOT EXISTS team_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  sender_user_profile_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  message text NOT NULL CHECK (length(message) > 0 AND length(message) <= 2000),
  message_type text DEFAULT 'text' CHECK (message_type IN ('text', 'file', 'image', 'system')),
  file_url text,
  file_name text,
  is_edited boolean DEFAULT false,
  edited_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  -- Ensure file_url is provided when message_type is file or image
  CONSTRAINT check_file_url CHECK (
    (message_type IN ('file', 'image') AND file_url IS NOT NULL) OR
    (message_type = 'text' AND file_url IS NULL)
  )
);

-- Enable Row Level Security
ALTER TABLE team_chat_messages ENABLE ROW LEVEL SECURITY;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_team_chat_messages_team_id 
  ON team_chat_messages(team_id);

CREATE INDEX IF NOT EXISTS idx_team_chat_messages_created_at 
  ON team_chat_messages(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_team_chat_messages_sender 
  ON team_chat_messages(sender_user_profile_id);

CREATE INDEX IF NOT EXISTS idx_team_chat_messages_team_created 
  ON team_chat_messages(team_id, created_at DESC);

-- RLS Policies

-- Policy: Team members can view their team's chat messages
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'team_chat_messages' AND policyname = 'Team members can view chat messages') THEN
        CREATE POLICY "Team members can view chat messages"
          ON team_chat_messages
          FOR SELECT
          TO authenticated
          USING (
            EXISTS (
              SELECT 1 FROM user_profiles 
              WHERE user_id = auth.uid() 
              AND team_id = team_chat_messages.team_id
            )
          );
    END IF;
END $$;

-- Policy: Team members can send messages to their team
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'team_chat_messages' AND policyname = 'Team members can send messages') THEN
        CREATE POLICY "Team members can send messages"
          ON team_chat_messages
          FOR INSERT
          TO authenticated
          WITH CHECK (
            EXISTS (
              SELECT 1 FROM user_profiles 
              WHERE user_id = auth.uid() 
              AND team_id = team_chat_messages.team_id
              AND profile_completed = true
            ) AND
            sender_user_profile_id = (
              SELECT id FROM user_profiles 
              WHERE user_id = auth.uid()
            )
          );
    END IF;
END $$;

-- Policy: Users can edit their own messages (within 5 minutes)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'team_chat_messages' AND policyname = 'Users can edit their own messages') THEN
        CREATE POLICY "Users can edit their own messages"
          ON team_chat_messages
          FOR UPDATE
          TO authenticated
          USING (
            sender_user_profile_id = (
              SELECT id FROM user_profiles 
              WHERE user_id = auth.uid()
            ) AND
            created_at > now() - interval '5 minutes'
          )
          WITH CHECK (
            sender_user_profile_id = (
              SELECT id FROM user_profiles 
              WHERE user_id = auth.uid()
            )
          );
    END IF;
END $$;

-- Policy: Users can delete their own messages (within 1 minute)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'team_chat_messages' AND policyname = 'Users can delete their own messages') THEN
        CREATE POLICY "Users can delete their own messages"
          ON team_chat_messages
          FOR DELETE
          TO authenticated
          USING (
            sender_user_profile_id = (
              SELECT id FROM user_profiles 
              WHERE user_id = auth.uid()
            ) AND
            created_at > now() - interval '1 minute'
          );
    END IF;
END $$;

-- Trigger to automatically update updated_at column
DROP TRIGGER IF EXISTS update_team_chat_messages_updated_at ON team_chat_messages;
CREATE TRIGGER update_team_chat_messages_updated_at
  BEFORE UPDATE ON team_chat_messages
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Function to handle message editing
CREATE OR REPLACE FUNCTION handle_message_edit()
RETURNS TRIGGER AS $$
BEGIN
  -- Set is_edited flag and edited_at timestamp
  IF OLD.message != NEW.message THEN
    NEW.is_edited = true;
    NEW.edited_at = now();
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to handle message editing
DROP TRIGGER IF EXISTS handle_message_edit_trigger ON team_chat_messages;
CREATE TRIGGER handle_message_edit_trigger
  BEFORE UPDATE ON team_chat_messages
  FOR EACH ROW
  EXECUTE FUNCTION handle_message_edit();

-- Create a view for chat messages with sender information
CREATE OR REPLACE VIEW chat_message_details AS
SELECT 
  tcm.id,
  tcm.team_id,
  tcm.message,
  tcm.message_type,
  tcm.file_url,
  tcm.file_name,
  tcm.is_edited,
  tcm.edited_at,
  tcm.created_at,
  tcm.updated_at,
  sender.first_name || ' ' || sender.last_name AS sender_name,
  sender.id AS sender_profile_id,
  sender.profile_picture_url AS sender_avatar,
  t.name AS team_name
FROM team_chat_messages tcm
JOIN user_profiles sender ON sender.id = tcm.sender_user_profile_id
JOIN teams t ON t.id = tcm.team_id
ORDER BY tcm.created_at ASC;

-- Grant permissions for the view
GRANT SELECT ON chat_message_details TO authenticated;

-- Function to get recent chat messages for a team
CREATE OR REPLACE FUNCTION get_team_chat_messages(
  p_team_id uuid,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  team_id uuid,
  message text,
  message_type text,
  file_url text,
  file_name text,
  is_edited boolean,
  edited_at timestamptz,
  created_at timestamptz,
  sender_name text,
  sender_profile_id uuid,
  sender_avatar text
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    tcm.id,
    tcm.team_id,
    tcm.message,
    tcm.message_type,
    tcm.file_url,
    tcm.file_name,
    tcm.is_edited,
    tcm.edited_at,
    tcm.created_at,
    sender.first_name || ' ' || sender.last_name AS sender_name,
    sender.id AS sender_profile_id,
    sender.profile_picture_url AS sender_avatar
  FROM team_chat_messages tcm
  JOIN user_profiles sender ON sender.id = tcm.sender_user_profile_id
  WHERE tcm.team_id = p_team_id
  ORDER BY tcm.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION get_team_chat_messages(uuid, integer, integer) TO authenticated;

-- Add chat-related columns to teams table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'teams' AND column_name = 'chat_enabled'
  ) THEN
    ALTER TABLE teams ADD COLUMN chat_enabled boolean DEFAULT true;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'teams' AND column_name = 'last_activity_at'
  ) THEN
    ALTER TABLE teams ADD COLUMN last_activity_at timestamptz DEFAULT now();
  END IF;
END $$;

-- Function to update team's last activity when a message is sent
CREATE OR REPLACE FUNCTION update_team_last_activity()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE teams 
  SET last_activity_at = now(), updated_at = now()
  WHERE id = NEW.team_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update team's last activity
DROP TRIGGER IF EXISTS update_team_last_activity_trigger ON team_chat_messages;
CREATE TRIGGER update_team_last_activity_trigger
  AFTER INSERT ON team_chat_messages
  FOR EACH ROW
  EXECUTE FUNCTION update_team_last_activity();

-- Create index on teams.last_activity_at for sorting
CREATE INDEX IF NOT EXISTS idx_teams_last_activity 
  ON teams(last_activity_at DESC);
