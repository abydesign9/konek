CREATE TABLE commerce_policy(
 company uuid PRIMARY KEY REFERENCES business_accounts(id), ceiling bigint NOT NULL DEFAULT 0,
 api_key uuid REFERENCES business_api_keys(id),changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE commerce_invoices(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), company uuid NOT NULL REFERENCES business_accounts(id),
 author uuid NOT NULL REFERENCES users(id), payee text NOT NULL, reference text NOT NULL,
 lines jsonb NOT NULL, discount bigint NOT NULL, tax bigint NOT NULL,total bigint NOT NULL CHECK(total>0),
 due timestamptz NOT NULL, version text NOT NULL, token text UNIQUE, state text NOT NULL DEFAULT 'draft',
 paid bigint NOT NULL DEFAULT 0 CHECK(paid BETWEEN 0 AND total), returned bigint NOT NULL DEFAULT 0 CHECK(returned BETWEEN 0 AND paid),
 disputed boolean NOT NULL DEFAULT false, next_notice timestamptz, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(company,reference)
);
CREATE FUNCTION commerce_locked() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Permanent history'; END $$;
CREATE TRIGGER commerce_fixed BEFORE UPDATE OF company,author,payee,reference,lines,discount,tax,total,due,version ON commerce_invoices FOR EACH ROW EXECUTE FUNCTION commerce_locked();
CREATE TABLE commerce_receipts(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),invoice uuid NOT NULL REFERENCES commerce_invoices(id),
 source text UNIQUE NOT NULL, amount bigint NOT NULL CHECK(amount>0), state text NOT NULL, journal uuid REFERENCES journals(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE commerce_runs(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),company uuid NOT NULL REFERENCES business_accounts(id),
 author uuid NOT NULL REFERENCES users(id), kind text NOT NULL, version text NOT NULL,content jsonb NOT NULL,
 total bigint NOT NULL CHECK(total>0), evidence text NOT NULL, state text NOT NULL DEFAULT 'draft',
 reviewer uuid REFERENCES users(id),reason text,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(company,version), CHECK(author<>reviewer)
);
CREATE TRIGGER commerce_file BEFORE UPDATE OF company,author,kind,version,content,total,evidence ON commerce_runs FOR EACH ROW EXECUTE FUNCTION commerce_locked();
CREATE TABLE commerce_rows(
 run uuid NOT NULL REFERENCES commerce_runs(id),company uuid NOT NULL REFERENCES business_accounts(id),row_id text NOT NULL,
 reference text NOT NULL,amount bigint NOT NULL,fee bigint NOT NULL,beneficiary uuid NOT NULL,
 PRIMARY KEY(run,row_id), UNIQUE(company,reference)
);
CREATE TABLE commerce_attempts(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),run uuid NOT NULL,row_id text NOT NULL,
 state text NOT NULL DEFAULT 'unknown',reserve uuid NOT NULL REFERENCES journals(id),posting uuid REFERENCES journals(id),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),FOREIGN KEY(run,row_id) REFERENCES commerce_rows(run,row_id)
);
CREATE UNIQUE INDEX commerce_once ON commerce_attempts(run,row_id) WHERE state<>'failed';
CREATE TABLE commerce_history(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),actor uuid,object_id uuid NOT NULL,action text NOT NULL,
 request text UNIQUE,digest text,created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TRIGGER commerce_protect BEFORE UPDATE OR DELETE ON commerce_history FOR EACH ROW EXECUTE FUNCTION commerce_locked();
CREATE TABLE commerce_agent_access(
 company uuid REFERENCES business_accounts(id),obligation uuid REFERENCES education_obligations(id),
 state text NOT NULL DEFAULT 'requested',expires timestamptz NOT NULL DEFAULT now()+interval '7 days',PRIMARY KEY(company,obligation)
);
INSERT INTO service_controls(service,mode) SELECT name,CASE WHEN current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AND name IN ('invoices','payroll') THEN 'internal' ELSE 'off' END
FROM unnest(ARRAY['invoices','payroll','invoice_api','education_agents']) name;
