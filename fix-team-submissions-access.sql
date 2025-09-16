-- Fix team_submissions access issues
-- This script will ensure proper RLS policies are in place

-- First, let's check the current state
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual
FROM pg_policies 
WHERE tablename = 'team_submissions';

-- Drop all existing policies to start fresh
DROP POLICY IF EXISTS "Team members can view their submission" ON team_submissions;
DROP POLICY IF EXISTS "Team members can create submission" ON team_submissions;
DROP POLICY IF EXISTS "Team members can update submission" ON team_submissions;
DROP POLICY IF EXISTS "Team members can delete submission" ON team_submissions;
DROP POLICY IF EXISTS "Team members can view their submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can insert their submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can update their submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can delete their submissions" ON team_submissions;
DROP POLICY IF EXISTS "view_team_submissions" ON team_submissions;
DROP POLICY IF EXISTS "insert_team_submissions" ON team_submissions;
DROP POLICY IF EXISTS "update_team_submissions" ON team_submissions;
DROP POLICY IF EXISTS "delete_team_submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can view submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can create submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can update submissions" ON team_submissions;

-- Ensure RLS is enabled
ALTER TABLE team_submissions ENABLE ROW LEVEL SECURITY;

-- Create simple, working policies

-- 1. SELECT policy - Allow authenticated users to view submissions for teams they belong to
CREATE POLICY "allow_select_team_submissions"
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

-- 2. INSERT policy - Allow authenticated users to create submissions for their team
CREATE POLICY "allow_insert_team_submissions"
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

-- 3. UPDATE policy - Allow authenticated users to update submissions for their team
CREATE POLICY "allow_update_team_submissions"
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

-- 4. DELETE policy - Allow authenticated users to delete submissions for their team
CREATE POLICY "allow_delete_team_submissions"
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

-- Test the policies by checking if a user can access their team's submissions
-- This will help identify if the issue is with the policies or the data
SELECT 
  'Current user can access team_submissions' as test,
  COUNT(*) as accessible_records
FROM team_submissions ts
WHERE team_id IN (
  SELECT team_id 
  FROM user_profiles 
  WHERE user_id = auth.uid() 
  AND team_id IS NOT NULL
); 