-- No legacy bank flags or funding rows are promoted to simulation evidence.
CREATE TABLE ngn_funding_intents (
 txn_id uuid PRIMARY KEY REFERENCES transactions(id),
 user_id uuid NOT NULL REFERENCES users(id),
 amount_minor bigint NOT NULL CHECK(amount_minor BETWEEN 10000 AND 9007199254740991),
 state text NOT NULL DEFAULT 'submitted' CHECK(state IN ('submitted','ready','unknown','confirmed','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ngn_intent_owner ON ngn_funding_intents(user_id,amount_minor);
CREATE TABLE ngn_bank_proofs (
 bank_id uuid PRIMARY KEY REFERENCES bank_accounts(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES users(id), generation bigint NOT NULL,
 provider text NOT NULL, bank_code text NOT NULL, bank_name text NOT NULL,
 account_name text NOT NULL, encrypted jsonb NOT NULL, last4 text NOT NULL,
 verified_at timestamptz NOT NULL DEFAULT now(), valid_until timestamptz NOT NULL,
 revoked_at timestamptz
);
CREATE VIEW ngn_owned_banks AS
 SELECT b.*,p.provider FROM bank_accounts b JOIN ngn_bank_proofs p ON p.bank_id=b.id
 JOIN users u ON u.id=b.user_id
 WHERE b.verified AND p.user_id=b.user_id AND p.generation=u.identity_generation
 AND identity_tier(u)>=2 AND p.revoked_at IS NULL AND p.valid_until>clock_timestamp()
 AND (p.bank_code,p.bank_name,p.account_name,p.encrypted,p.last4)=
 (b.bank_code,b.bank_name,b.account_name,b.account_number_encrypted,b.account_number_last4);
-- Synthetic issuer allocation. Never infer ownership from a typed number or a resolved name.
CREATE TABLE ngn_lab_directory (
 user_id uuid PRIMARY KEY REFERENCES users(id),
 serial_no integer GENERATED ALWAYS AS IDENTITY UNIQUE CHECK(serial_no BETWEEN 1 AND 99999999)
);
