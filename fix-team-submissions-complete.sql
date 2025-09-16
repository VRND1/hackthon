-- Comprehensive fix for team_submissions access issues
-- This script addresses RLS policies, authentication, and data integrity

-- 1. First, let's check the current state of the table and policies
SELECT 
  'Current policies for team_submissions' as info,
  policyname,
  cmd,
  permissive,
  roles
FROM pg_policies 
WHERE tablename = 'team_submissions'
ORDER BY cmd;

-- 2. Drop ALL existing policies to start fresh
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
DROP POLICY IF EXISTS "allow_select_team_submissions" ON team_submissions;
DROP POLICY IF EXISTS "allow_insert_team_submissions" ON team_submissions;
DROP POLICY IF EXISTS "allow_update_team_submissions" ON team_submissions;
DROP POLICY IF EXISTS "allow_delete_team_submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can view submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can create submissions" ON team_submissions;
DROP POLICY IF EXISTS "Team members can update submissions" ON team_submissions;

-- 3. Ensure RLS is enabled
ALTER TABLE team_submissions ENABLE ROW LEVEL SECURITY;

-- 4. Create new, simplified policies that work reliably

-- SELECT policy - Allow authenticated users to view submissions for teams they belong to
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

-- INSERT policy - Allow authenticated users to create submissions for their team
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

-- UPDATE policy - Allow authenticated users to update submissions for their team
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

-- DELETE policy - Allow authenticated users to delete submissions for their team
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

-- 5. Verify the new policies
SELECT 
  'New policies created' as info,
  policyname,
  cmd,
  permissive,
  roles
FROM pg_policies 
WHERE tablename = 'team_submissions'
ORDER BY cmd;

-- 6. Check if the table structure is correct
SELECT 
  'Table structure check' as info,
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns 
WHERE table_name = 'team_submissions'
ORDER BY ordinal_position;

-- 7. Check for any data integrity issues
SELECT 
  'Data integrity check' as info,
  COUNT(*) as total_submissions,
  COUNT(DISTINCT team_id) as unique_teams,
  COUNT(CASE WHEN team_id IS NULL THEN 1 END) as null_team_ids
FROM team_submissions;

-- 8. Check if there are any orphaned submissions (teams that don't exist)
SELECT 
  'Orphaned submissions check' as info,
  COUNT(*) as orphaned_submissions
FROM team_submissions ts
LEFT JOIN teams t ON t.id = ts.team_id
WHERE t.id IS NULL;

-- 9. Check user profiles and team relationships
SELECT 
  'User profiles check' as info,
  COUNT(*) as total_profiles,
  COUNT(CASE WHEN team_id IS NOT NULL THEN 1 END) as profiles_with_teams,
  COUNT(CASE WHEN team_id IS NULL THEN 1 END) as profiles_without_teams
FROM user_profiles;

-- 10. Test query to see if a user can access their team's submissions
-- This will help identify if the issue is with the policies or the data
SELECT 
  'Test: User access to team submissions' as test,
  COUNT(*) as accessible_submissions
FROM team_submissions ts
WHERE EXISTS (
  SELECT 1 
  FROM user_profiles up
  WHERE up.user_id = auth.uid() 
  AND up.team_id = ts.team_id
);

-- 11. Check if the submission_details view exists and is accessible
SELECT 
  'View check' as info,
  table_name,
  table_type
FROM information_schema.tables 
WHERE table_name = 'submission_details';

-- 12. Grant necessary permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON team_submissions TO authenticated;
GRANT SELECT ON submission_details TO authenticated;

-- 13. Final verification
SELECT 
  'Final verification' as info,
  'RLS enabled' as rls_status,
  (SELECT COUNT(*) FROM pg_policies WHERE tablename = 'team_submissions') as policy_count,
  (SELECT COUNT(*) FROM team_submissions) as submission_count; 