-- Fix RLS policies for team_submissions table
-- This will allow team members to view and manage their team's submissions

-- First, enable RLS if not already enabled
ALTER TABLE team_submissions ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Team members can view their submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can insert their submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can update their submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can delete their submissions" ON team_submissions;

-- Create policy for SELECT (viewing submissions)
CREATE POLICY "Team members can view their submissions"
ON team_submissions
FOR SELECT
USING (
  team_id IN (
    SELECT team_id 
    FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND team_id IS NOT NULL
  )
);

-- Create policy for INSERT (creating submissions)
CREATE POLICY "Team members can insert their submissions"
ON team_submissions
FOR INSERT
WITH CHECK (
  team_id IN (
    SELECT team_id 
    FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND team_id IS NOT NULL
  )
);

-- Create policy for UPDATE (updating submissions)
CREATE POLICY "Team members can update their submissions"
ON team_submissions
FOR UPDATE
USING (
  team_id IN (
    SELECT team_id 
    FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND team_id IS NOT NULL
  )
)
WITH CHECK (
  team_id IN (
    SELECT team_id 
    FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND team_id IS NOT NULL
  )
);

-- Create policy for DELETE (deleting submissions)
CREATE POLICY "Team members can delete their submissions"
ON team_submissions
FOR DELETE
USING (
  team_id IN (
    SELECT team_id 
    FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND team_id IS NOT NULL
  )
);

-- Verify the policies were created
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies 
WHERE tablename = 'team_submissions'; 