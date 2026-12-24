-- Existing cards are retained. Never infer new issuer evidence for a legacy card.
CREATE TABLE card_profiles(
 id uuid PRIMARY KEY, personal_id uuid UNIQUE REFERENCES cards(id), company_id uuid UNIQUE REFERENCES business_cards(id),
 owner_id uuid NOT NULL, holder uuid NOT NULL REFERENCES users(id), product uuid NOT NULL REFERENCES card_products(id),
 currency text NOT NULL CHECK(currency IN ('USD','NGN')), form text NOT NULL CHECK(form IN ('physical','virtual')),
 fees jsonb NOT NULL, state text NOT NULL DEFAULT 'pending', shipping text, destination text,
 wallet uuid NOT NULL REFERENCES ledger_accounts(id), purse uuid NOT NULL UNIQUE REFERENCES ledger_accounts(id),
 per_purchase bigint NOT NULL CHECK(per_purchase>0), monthly bigint NOT NULL CHECK(monthly>=per_purchase),
 categories text[] NOT NULL, expires_at timestamptz NOT NULL DEFAULT now()+interval '3 years',
 blocked boolean NOT NULL DEFAULT false, lost boolean NOT NULL DEFAULT false, generation int NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK((personal_id IS NOT NULL AND personal_id=id AND company_id IS NULL AND owner_id=holder)
 OR (company_id IS NOT NULL AND company_id=id AND personal_id IS NULL)),
 CHECK(state IN ('pending','active','frozen','rejected','shipping','delivered','expired','terminated'))
);
CREATE INDEX card_profiles_owner ON card_profiles(owner_id,holder);
CREATE TABLE card_instructions(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), profile uuid NOT NULL REFERENCES card_profiles(id),
 action text NOT NULL, amount bigint NOT NULL CHECK(amount>=0), fee bigint NOT NULL CHECK(fee>=0),
 generation integer NOT NULL, state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','unknown','confirmed','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(), checked_at timestamptz
);
CREATE UNIQUE INDEX card_open_action ON card_instructions(profile,action) WHERE state IN ('pending','unknown');
CREATE TABLE card_lab_results(
 instruction uuid PRIMARY KEY REFERENCES card_instructions(id), profile uuid NOT NULL, currency text NOT NULL,
 generation integer NOT NULL, action text NOT NULL, amount bigint NOT NULL, fee bigint NOT NULL,
 outcome text NOT NULL CHECK(outcome IN ('confirmed','rejected','unknown'))
);
CREATE TABLE card_purchases(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), profile uuid NOT NULL REFERENCES card_profiles(id),
 reference text NOT NULL UNIQUE, amount bigint NOT NULL CHECK(amount>0), category text NOT NULL,
 captured bigint NOT NULL DEFAULT 0, released bigint NOT NULL DEFAULT 0, refunded bigint NOT NULL DEFAULT 0,
 refund_due bigint NOT NULL DEFAULT 0, declined boolean NOT NULL DEFAULT false, disputed boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(least(captured,released,refunded,refund_due)>=0 AND captured+released<=amount AND refunded+refund_due<=captured)
);
CREATE INDEX card_purchase_profile ON card_purchases(profile,created_at);
CREATE TABLE card_records(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), profile uuid NOT NULL REFERENCES card_profiles(id),
 reference text NOT NULL, action text NOT NULL, amount bigint NOT NULL DEFAULT 0,
 journal uuid UNIQUE REFERENCES journals(id), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(profile,reference,action)
);
CREATE TRIGGER card_records_lock BEFORE UPDATE OR DELETE ON card_records FOR EACH ROW EXECUTE FUNCTION money_no_rewrite();
CREATE TABLE card_commands(
 scope text NOT NULL, key text NOT NULL, digest text NOT NULL, result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(scope,key)
);
CREATE TABLE card_claims(
 purchase uuid PRIMARY KEY REFERENCES card_purchases(id), actor uuid NOT NULL REFERENCES users(id),
 reason text NOT NULL, state text NOT NULL DEFAULT 'open', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE card_lab_events(event_id text PRIMARY KEY,digest text NOT NULL,result text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE card_purchases ADD COLUMN generation integer NOT NULL;
ALTER TABLE card_products ADD COLUMN wallet_linked boolean NOT NULL DEFAULT false;
UPDATE card_products SET wallet_linked=true WHERE name='Classic USD Card' AND currency='USD';
ALTER TABLE card_profiles ADD COLUMN wallet_linked boolean NOT NULL DEFAULT false;
