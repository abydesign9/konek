ALTER TABLE virtual_accounts ADD COLUMN receive_until timestamptz,
 ADD COLUMN receive_generation integer, ADD COLUMN payer_class text;
CREATE TABLE money_returns(
 txn uuid PRIMARY KEY REFERENCES transactions(id), provider text NOT NULL, event_id text NOT NULL,
 state text NOT NULL CHECK(state IN ('review','returned')), journal uuid UNIQUE REFERENCES journals(id),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(provider,event_id)
);
CREATE TABLE money_beneficiaries(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), owner_id uuid NOT NULL REFERENCES users(id),
 destination text NOT NULL, display_name text NOT NULL, ending text NOT NULL,
 saved boolean NOT NULL, version integer NOT NULL DEFAULT 1, retired boolean NOT NULL DEFAULT false
);
CREATE TABLE money_quotes(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), owner_id uuid NOT NULL REFERENCES users(id),
 generation integer NOT NULL, source text NOT NULL CHECK(source IN ('USD','EUR','GBP')),
 gross bigint NOT NULL CHECK(gross BETWEEN 100 AND 500000), fee bigint NOT NULL CHECK(fee>=0 AND fee<gross),
 rate integer NOT NULL CHECK(rate>0), net bigint NOT NULL CHECK(net=(gross-fee)*rate),
 beneficiary uuid REFERENCES money_beneficiaries(id), version integer, destination text, ending text, recipient text,
 purpose text NOT NULL, provider text NOT NULL DEFAULT 'konek_lab_v1', created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '5 minutes',
 accepted_at timestamptz, request_key text, UNIQUE(owner_id,request_key),
 state text NOT NULL DEFAULT 'quoted' CHECK(state IN ('quoted','reserved','converted','sent','received','failed','payout_failed','returned','review')),
 CHECK(beneficiary IS NULL OR source='GBP')
);
CREATE TABLE money_events(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), quote_id uuid NOT NULL REFERENCES money_quotes(id),
 stage text NOT NULL, journal_id uuid UNIQUE REFERENCES journals(id), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(quote_id,stage)
);
CREATE TABLE money_requests(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), owner_id uuid NOT NULL REFERENCES users(id), payee text NOT NULL,
 token uuid UNIQUE NOT NULL DEFAULT uuid_generate_v4(), currency text NOT NULL CHECK(currency IN ('USD','GBP','EUR','NGN')),
 amount bigint NOT NULL CHECK(amount BETWEEN 100 AND 500000), purpose text NOT NULL,
 expires_at timestamptz NOT NULL, state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','declined','revoked','paid','returned')),
 txn uuid UNIQUE REFERENCES transactions(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE money_keys(owner_id uuid NOT NULL REFERENCES users(id), key text NOT NULL, payload jsonb NOT NULL,
 result jsonb NOT NULL, PRIMARY KEY(owner_id,key));
CREATE TABLE money_lab_receipts(
 reference text PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users(id), receipt jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX money_owner ON money_quotes(owner_id,created_at DESC);
CREATE INDEX money_request_owner ON money_requests(owner_id,created_at DESC);
ALTER TABLE money_quotes ADD COLUMN terms jsonb;
CREATE TABLE money_lab_outcomes(
 quote_id uuid NOT NULL REFERENCES money_quotes(id), stage text NOT NULL,
 outcome text NOT NULL CHECK(outcome IN ('confirmed','unknown','rejected','returned')),
 PRIMARY KEY(quote_id,stage)
);
CREATE FUNCTION money_terms(q money_quotes) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT to_jsonb(q)-ARRAY['terms','request_key','state','accepted_at']
$$;
CREATE TABLE money_request_checkouts(
 request_id uuid PRIMARY KEY REFERENCES money_requests(id), payer uuid NOT NULL REFERENCES users(id),
 reference uuid NOT NULL UNIQUE DEFAULT uuid_generate_v4(), owner_id uuid NOT NULL REFERENCES users(id),
 currency text NOT NULL, amount bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
