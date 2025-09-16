-- Final fix for team_submissions RLS policies
-- This will safely remove all existing policies and create new ones

-- First, let's see what policies currently exist
SELECT policyname FROM pg_policies WHERE tablename = 'team_submissions';

-- Drop ALL possible policy names that might exist
DROP POLICY IF EXISTS "Team leaders can delete submission" ON team_submissions;
DROP POLICY IF EXISTS "Team members can create submission" ON team_submissions;
DROP POLICY IF EXISTS "Team members can delete their submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can insert their submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can update submission" ON team_submissions;
DROP POLICY IF EXISTS "Team members can update their submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can view their submissions" ON team_submissions;

-- Also drop any policies with similar names that might exist
DROP POLICY IF EXISTS "Allow team members to view submissions" ON team_submissions;
DROP POLICY IF EXISTS "Allow team members to insert submissions" ON team_submissions;
DROP POLICY IF EXISTS "Allow team members to update submissions" ON team_submissions;
DROP POLICY IF EXISTS "Allow team members to delete submissions" ON team_submissions;

-- Ensure RLS is enabled
ALTER TABLE team_submissions ENABLE ROW LEVEL SECURITY;

-- Create new policies with unique names

-- 1. SELECT policy - Team members can view their team's submissions
CREATE POLICY "view_team_submissions"
ON team_submissions
FOR SELECT
TO authenticated
USING (
  team_id IN (
    SELECT team_id 
    FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND team_id IS NOT NULL
  )
);

-- 2. INSERT policy - Team members can create submissions for their team
CREATE POLICY "insert_team_submissions"
ON team_submissions
FOR INSERT
TO authenticated
WITH CHECK (
  team_id IN (
    SELECT team_id 
    FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND team_id IS NOT NULL
  )
);

-- 3. UPDATE policy - Team members can update their team's submissions
CREATE POLICY "update_team_submissions"
ON team_submissions
FOR UPDATE
TO authenticated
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

-- 4. DELETE policy - Team members can delete their team's submissions
CREATE POLICY "delete_team_submissions"
ON team_submissions
FOR DELETE
TO authenticated
USING (
  team_id IN (
    SELECT team_id 
    FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND team_id IS NOT NULL
  )
);

-- Verify the new policies
SELECT 
  policyname,
  cmd,
  permissive,
  roles
FROM pg_policies 
WHERE tablename = 'team_submissions'
ORDER BY cmd; 