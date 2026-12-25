CREATE TABLE identity_cases (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 user_id uuid NOT NULL REFERENCES users(id),
 generation integer NOT NULL,
 kind text NOT NULL CHECK(kind IN ('mismatch','appeal','lost_key')),
 state text NOT NULL DEFAULT 'submitted' CHECK(state IN ('submitted','information','answered','second_review','recheck','upheld','escalated')),
 question text CHECK(question IN ('legal_name','document','other')),
 answer text,
 proposer uuid REFERENCES admin_users(id),
 version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,generation,kind)
);
CREATE INDEX identity_cases_queue ON identity_cases(state,updated_at);
ALTER TABLE recovery_notifications ADD COLUMN attempts integer NOT NULL DEFAULT 0,
 ADD COLUMN next_attempt_at timestamptz DEFAULT now()+interval '10 minutes',
 ADD COLUMN contact_hash text;
