-- External checkout only. These amounts are evidence, never wallet assets.
CREATE TABLE education_obligations (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), student uuid NOT NULL REFERENCES users(id),
 school text NOT NULL, purpose text NOT NULL, reference text NOT NULL,
 currency text NOT NULL, total bigint NOT NULL CHECK(total>0), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(student,school,reference)
);
CREATE TABLE education_shares (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), obligation uuid NOT NULL REFERENCES education_obligations(id),
 payer uuid NOT NULL REFERENCES users(id), amount bigint NOT NULL CHECK(amount>0),
 token_hash text UNIQUE NOT NULL, expires timestamptz NOT NULL, family boolean NOT NULL,
 state text NOT NULL DEFAULT 'invited' CHECK(state IN ('invited','pledged','declined','revoked','blocked','initiated','received','delivered','allocated','failed')),
 revoked boolean NOT NULL DEFAULT false, reminders boolean NOT NULL DEFAULT false, next_reminder timestamptz,
 request_id uuid UNIQUE, exact_ngn bigint, valid_until timestamptz, initiated_at timestamptz,
 refund_id uuid UNIQUE, returned bigint NOT NULL DEFAULT 0 CHECK(returned BETWEEN 0 AND amount),
 fx_ngn bigint, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX education_share_owner ON education_shares(obligation);
CREATE INDEX education_share_payer ON education_shares(payer);
CREATE TABLE education_blocks(student uuid REFERENCES users(id), payer uuid REFERENCES users(id), PRIMARY KEY(student,payer));
CREATE TABLE education_consent(student uuid PRIMARY KEY REFERENCES users(id), agreed boolean NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE education_log(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), actor uuid REFERENCES users(id), subject uuid NOT NULL,
 action text NOT NULL, event_key text UNIQUE, fingerprint text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX education_history ON education_log(subject,created_at);
