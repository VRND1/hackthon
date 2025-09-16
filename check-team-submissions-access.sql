-- Check and fix team_submissions access issues
-- Run this in your Supabase SQL editor

-- 1. Check current RLS policies
SELECT 
  'Current RLS policies for team_submissions' as info,
  policyname,
  cmd,
  permissive,
  roles,
  qual
FROM pg_policies 
WHERE tablename = 'team_submissions'
ORDER BY cmd;

-- 2. Check if RLS is enabled
SELECT 
  'RLS status for team_submissions' as info,
  schemaname,
  tablename,
  rowsecurity
FROM pg_tables 
WHERE tablename = 'team_submissions';

-- 3. Check user profile and team relationship
-- Replace '20d41a6216@gmail.com' with the actual user email
SELECT 
  'User profile check' as info,
  up.id as profile_id,
  up.user_id,
  up.first_name,
  up.last_name,
  up.team_id,
  t.name as team_name,
  t.id as team_id
FROM user_profiles up
LEFT JOIN teams t ON t.id = up.team_id
WHERE up.user_id = (
  SELECT id FROM auth.users 
  WHERE email = '20d41a6216@gmail.com'
);

-- 4. Check if team_submissions table has data
SELECT 
  'Team submissions data check' as info,
  COUNT(*) as total_submissions,
  COUNT(DISTINCT team_id) as unique_teams
FROM team_submissions;

-- 5. Check specific team submissions
-- Replace the team_id with the actual team_id from step 3
SELECT 
  'Specific team submissions' as info,
  id,
  team_id,
  submission_status,
  created_at
FROM team_submissions 
WHERE team_id = 'ca2e8089-95ec-4a5d-97ad-916cbb132ad4';

-- 6. Test RLS policy manually
-- This simulates what the RLS policy should allow
SELECT 
  'RLS policy test' as info,
  COUNT(*) as accessible_submissions
FROM team_submissions ts
WHERE EXISTS (
  SELECT 1 
  FROM user_profiles up
  WHERE up.user_id = (
    SELECT id FROM auth.users 
    WHERE email = '20d41a6216@gmail.com'
  )
  AND up.team_id = ts.team_id
);

-- 7. If the above shows issues, recreate the policies
-- Uncomment and run this section if needed:

/*
-- Drop existing policies
DROP POLICY IF EXISTS "team_submissions_select" ON team_submissions;
DROP POLICY IF EXISTS "team_submissions_insert" ON team_submissions;
DROP POLICY IF EXISTS "team_submissions_update" ON team_submissions;
DROP POLICY IF EXISTS "team_submissions_delete" ON team_submissions;

-- Ensure RLS is enabled
ALTER TABLE team_submissions ENABLE ROW LEVEL SECURITY;

-- Create new policies
CREATE POLICY "team_submissions_select"
ON team_submissions
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 
    FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND team_id = team_submissions.team_id
  )
);

CREATE POLICY "team_submissions_insert"
ON team_submissions
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 
    FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND team_id = team_submissions.team_id
  )
);

CREATE POLICY "team_submissions_update"
ON team_submissions
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 
    FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND team_id = team_submissions.team_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 
    FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND team_id = team_submissions.team_id
  )
);

CREATE POLICY "team_submissions_delete"
ON team_submissions
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 
    FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND team_id = team_submissions.team_id
  )
);
*/ 