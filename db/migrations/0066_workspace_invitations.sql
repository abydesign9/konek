ALTER TABLE business_team_members
  ADD COLUMN invitation_id uuid UNIQUE,
  ADD COLUMN invite_expires_at timestamptz,
  ADD COLUMN accepted_at timestamptz;
CREATE INDEX team_invites_due ON business_team_members(user_id,invite_expires_at) WHERE status='invited';
