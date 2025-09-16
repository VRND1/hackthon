-- Add missing payment and profile columns to hackathon_registrations table

-- Add payment-related columns
ALTER TABLE hackathon_registrations 
ADD COLUMN IF NOT EXISTS payment_status VARCHAR(20) DEFAULT 'pending' 
    CHECK (payment_status IN ('pending', 'completed', 'failed', 'cancelled', 'refunded'));

ALTER TABLE hackathon_registrations 
ADD COLUMN IF NOT EXISTS payment_intent_id TEXT;

ALTER TABLE hackathon_registrations 
ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT;

ALTER TABLE hackathon_registrations 
ADD COLUMN IF NOT EXISTS amount_paid DECIMAL(10,2) DEFAULT 0.00;

-- Add profile completion column
ALTER TABLE hackathon_registrations 
ADD COLUMN IF NOT EXISTS profile_completed BOOLEAN DEFAULT FALSE;

-- Add user_id column for linking to Supabase Auth
ALTER TABLE hackathon_registrations 
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

-- Add indexes for new columns
CREATE INDEX IF NOT EXISTS idx_hackathon_registrations_payment_intent 
    ON hackathon_registrations(payment_intent_id);

CREATE INDEX IF NOT EXISTS idx_hackathon_registrations_stripe_customer 
    ON hackathon_registrations(stripe_customer_id);

CREATE INDEX IF NOT EXISTS idx_hackathon_registrations_payment_status 
    ON hackathon_registrations(payment_status);

CREATE INDEX IF NOT EXISTS idx_hackathon_registrations_user_id 
    ON hackathon_registrations(user_id);

-- Create teams table if it doesn't exist
CREATE TABLE IF NOT EXISTS teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    leader_user_profile_id UUID NOT NULL,
    max_members INTEGER DEFAULT 4 CHECK (max_members BETWEEN 1 AND 6),
    is_open BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create user_profiles table if it doesn't exist
CREATE TABLE IF NOT EXISTS user_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    registration_id UUID REFERENCES hackathon_registrations(id),
    user_id UUID REFERENCES auth.users(id),
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    bio TEXT,
    github_url TEXT,
    linkedin_url TEXT,
    portfolio_url TEXT,
    profile_picture_url TEXT,
    team_id UUID, -- Remove foreign key constraint temporarily
    profile_completed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create team_submissions table if it doesn't exist
CREATE TABLE IF NOT EXISTS team_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID REFERENCES teams(id),
    submitted_by_user_profile_id UUID REFERENCES user_profiles(id),
    executive_summary_url TEXT,
    presentation_slides_url TEXT,
    python_code_url TEXT,
    video_presentation_url TEXT,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on new tables
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_submissions ENABLE ROW LEVEL SECURITY;

-- Add RLS policies for teams (only if they don't exist)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'teams' AND policyname = 'Anyone can view teams') THEN
        CREATE POLICY "Anyone can view teams" ON teams FOR SELECT USING (true);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'teams' AND policyname = 'Team leaders can update their team') THEN
        CREATE POLICY "Team leaders can update their team" ON teams FOR UPDATE USING (
            leader_user_profile_id IN (
                SELECT id FROM user_profiles WHERE user_id = auth.uid()
            )
        );
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'teams' AND policyname = 'Authenticated users can create teams') THEN
        CREATE POLICY "Authenticated users can create teams" ON teams FOR INSERT WITH CHECK (auth.role() = 'authenticated');
    END IF;
END $$;

-- Add RLS policies for user_profiles (only if they don't exist)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'user_profiles' AND policyname = 'Users can view their own profile') THEN
        CREATE POLICY "Users can view their own profile" ON user_profiles FOR SELECT USING (
            user_id = auth.uid() OR 
            EXISTS (
                SELECT 1 FROM hackathon_registrations 
                WHERE id = user_profiles.registration_id 
                AND email = auth.jwt() ->> 'email'
            )
        );
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'user_profiles' AND policyname = 'Users can update their own profile') THEN
        CREATE POLICY "Users can update their own profile" ON user_profiles FOR UPDATE USING (
            user_id = auth.uid() OR 
            EXISTS (
                SELECT 1 FROM hackathon_registrations 
                WHERE id = user_profiles.registration_id 
                AND email = auth.jwt() ->> 'email'
            )
        );
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'user_profiles' AND policyname = 'Authenticated users can create profiles') THEN
        CREATE POLICY "Authenticated users can create profiles" ON user_profiles FOR INSERT WITH CHECK (auth.role() = 'authenticated');
    END IF;
END $$;

-- Add RLS policies for team_submissions (only if they don't exist)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'team_submissions' AND policyname = 'Team members can view submissions') THEN
        CREATE POLICY "Team members can view submissions" ON team_submissions FOR SELECT USING (
            team_id IN (
                SELECT team_id FROM user_profiles WHERE user_id = auth.uid()
            )
        );
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'team_submissions' AND policyname = 'Team members can update submissions') THEN
        CREATE POLICY "Team members can update submissions" ON team_submissions FOR UPDATE USING (
            team_id IN (
                SELECT team_id FROM user_profiles WHERE user_id = auth.uid()
            )
        );
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'team_submissions' AND policyname = 'Team members can create submissions') THEN
        CREATE POLICY "Team members can create submissions" ON team_submissions FOR INSERT WITH CHECK (
            team_id IN (
                SELECT team_id FROM user_profiles WHERE user_id = auth.uid()
            )
        );
    END IF;
END $$;

-- Add indexes for new tables
CREATE INDEX IF NOT EXISTS idx_teams_name ON teams(name);
CREATE INDEX IF NOT EXISTS idx_teams_leader ON teams(leader_user_profile_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_registration ON user_profiles(registration_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_user ON user_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_team ON user_profiles(team_id);
CREATE INDEX IF NOT EXISTS idx_team_submissions_team ON team_submissions(team_id);

-- Add foreign key constraints after tables are created
DO $$
BEGIN
    -- Add foreign key constraint for user_profiles.team_id if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'user_profiles_team_id_fkey' 
        AND table_name = 'user_profiles'
    ) THEN
        ALTER TABLE user_profiles 
        ADD CONSTRAINT user_profiles_team_id_fkey 
        FOREIGN KEY (team_id) REFERENCES teams(id);
    END IF;
    
    -- Add foreign key constraint for teams.leader_user_profile_id if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'teams_leader_user_profile_id_fkey' 
        AND table_name = 'teams'
    ) THEN
        ALTER TABLE teams 
        ADD CONSTRAINT teams_leader_user_profile_id_fkey 
        FOREIGN KEY (leader_user_profile_id) REFERENCES user_profiles(id);
    END IF;
END $$; 