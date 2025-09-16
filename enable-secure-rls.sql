-- Re-enable RLS with a secure policy for user_profiles
-- This policy allows users to access only their own profiles

-- Re-enable RLS
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Drop any existing policies
DROP POLICY IF EXISTS "Allow all authenticated users to read user_profiles" ON user_profiles;
DROP POLICY IF EXISTS "Allow all authenticated users to manage user_profiles" ON user_profiles;
DROP POLICY IF EXISTS "Allow authenticated users to read profiles" ON user_profiles;
DROP POLICY IF EXISTS "Allow authenticated users to manage profiles" ON user_profiles;
DROP POLICY IF EXISTS "Users can read their own profiles" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert their own profiles" ON user_profiles;
DROP POLICY IF EXISTS "Users can update their own profiles" ON user_profiles;

-- Create more permissive policies that handle missing profiles
CREATE POLICY "Users can read profiles by registration email"
ON user_profiles
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM hackathon_registrations 
    WHERE id = user_profiles.registration_id 
    AND email = auth.jwt() ->> 'email'
  )
  OR
  user_profiles.user_id = auth.uid()
);

CREATE POLICY "Users can insert profiles for their registration"
ON user_profiles
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM hackathon_registrations 
    WHERE id = user_profiles.registration_id 
    AND email = auth.jwt() ->> 'email'
  )
  OR
  user_profiles.user_id = auth.uid()
);

CREATE POLICY "Users can update their own profiles"
ON user_profiles
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM hackathon_registrations 
    WHERE id = user_profiles.registration_id 
    AND email = auth.jwt() ->> 'email'
  )
  OR
  user_profiles.user_id = auth.uid()
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM hackathon_registrations 
    WHERE id = user_profiles.registration_id 
    AND email = auth.jwt() ->> 'email'
  )
  OR
  user_profiles.user_id = auth.uid()
);

-- Also allow service role to access all profiles (for edge functions)
CREATE POLICY "Service role can access all profiles"
ON user_profiles
FOR ALL
TO service_role
USING (true)
WITH CHECK (true); 