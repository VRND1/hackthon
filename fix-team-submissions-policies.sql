-- Clean up and fix team_submissions RLS policies
-- This will remove all existing policies and create proper ones

-- First, drop ALL existing policies for team_submissions
DROP POLICY IF EXISTS "Team leaders can delete submission" ON team_submissions;
DROP POLICY IF EXISTS "Team members can create submission" ON team_submissions;
DROP POLICY IF EXISTS "Team members can delete their submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can insert their submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can update submission" ON team_submissions;
DROP POLICY IF EXISTS "Team members can update their submissions" ON team_submissions;

-- Ensure RLS is enabled
ALTER TABLE team_submissions ENABLE ROW LEVEL SECURITY;

-- Create clean, simple policies

-- 1. SELECT policy - Team members can view their team's submissions
CREATE POLICY "Team members can view their submissions"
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
CREATE POLICY "Team members can insert their submissions"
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
CREATE POLICY "Team members can update their submissions"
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
CREATE POLICY "Team members can delete their submissions"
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
  roles,
  qual
FROM pg_policies 
WHERE tablename = 'team_submissions'
ORDER BY cmd; 