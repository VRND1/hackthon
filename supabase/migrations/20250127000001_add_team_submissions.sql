-- Create team_submissions table
CREATE TABLE IF NOT EXISTS team_submissions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    project_title TEXT,
    project_description TEXT,
    project_url TEXT,
    github_repo_url TEXT,
    demo_video_url TEXT,
    presentation_url TEXT,
    submission_status TEXT DEFAULT 'draft' CHECK (submission_status IN ('draft', 'submitted', 'under_review', 'approved', 'rejected')),
    submission_date TIMESTAMPTZ,
    review_notes TEXT,
    score INTEGER CHECK (score >= 0 AND score <= 100),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE team_submissions ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_team_submissions_team_id ON team_submissions(team_id);
CREATE INDEX IF NOT EXISTS idx_team_submissions_status ON team_submissions(submission_status);
CREATE INDEX IF NOT EXISTS idx_team_submissions_created_at ON team_submissions(created_at DESC);

-- RLS Policies
DO $$
BEGIN
    -- Policy: Team members can view their team's submission
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'team_submissions' AND policyname = 'Team members can view submissions') THEN
        CREATE POLICY "Team members can view submissions"
          ON team_submissions
          FOR SELECT
          TO authenticated
          USING (
            EXISTS (
              SELECT 1 FROM user_profiles 
              WHERE user_id = auth.uid() 
              AND team_id = team_submissions.team_id
            )
          );
    END IF;

    -- Policy: Team members can create submissions for their team
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'team_submissions' AND policyname = 'Team members can create submissions') THEN
        CREATE POLICY "Team members can create submissions"
          ON team_submissions
          FOR INSERT
          TO authenticated
          WITH CHECK (
            EXISTS (
              SELECT 1 FROM user_profiles 
              WHERE user_id = auth.uid() 
              AND team_id = team_submissions.team_id
              AND profile_completed = true
            )
          );
    END IF;

    -- Policy: Team members can update their team's submission
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'team_submissions' AND policyname = 'Team members can update submissions') THEN
        CREATE POLICY "Team members can update submissions"
          ON team_submissions
          FOR UPDATE
          TO authenticated
          USING (
            EXISTS (
              SELECT 1 FROM user_profiles 
              WHERE user_id = auth.uid() 
              AND team_id = team_submissions.team_id
            )
          )
          WITH CHECK (
            EXISTS (
              SELECT 1 FROM user_profiles 
              WHERE user_id = auth.uid() 
              AND team_id = team_submissions.team_id
            )
          );
    END IF;
END $$;

-- Trigger to automatically update updated_at column
DROP TRIGGER IF EXISTS update_team_submissions_updated_at ON team_submissions;
CREATE TRIGGER update_team_submissions_updated_at
  BEFORE UPDATE ON team_submissions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
