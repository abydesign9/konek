CREATE TABLE personal_access (
  user_id uuid PRIMARY KEY REFERENCES users(id),
  residence text NOT NULL CHECK (residence = 'NG'),
  intended_use text NOT NULL CHECK (intended_use IN ('connectivity','payments','education')),
  adult_confirmed boolean NOT NULL CHECK (adult_confirmed),
  terms_version text NOT NULL,
  privacy_version text NOT NULL,
  marketing_opt_in boolean NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  email_verified_at timestamptz NOT NULL DEFAULT now(),
  recovery_hash text NOT NULL,
  recovered_at timestamptz,
  payout_hold_until timestamptz
);
CREATE TABLE recovery_notifications (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);
