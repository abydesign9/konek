-- Enrolment is an operator-controlled activity. No default or shared seed.
CREATE TABLE admin_factors (
  admin_id uuid PRIMARY KEY REFERENCES admin_users(id),
  id uuid NOT NULL UNIQUE DEFAULT uuid_generate_v4(),
  seed_envelope jsonb NOT NULL,
  last_counter bigint NOT NULL DEFAULT -1,
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  disabled_at timestamptz
);
ALTER TABLE admin_sessions ADD COLUMN factor_id uuid REFERENCES admin_factors(id);
