CREATE TABLE ops_cases(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),area text NOT NULL,reference uuid NOT NULL,
 owner uuid REFERENCES admin_users(id),state text NOT NULL DEFAULT 'open',priority text NOT NULL,
 partner text NOT NULL,jurisdiction text NOT NULL,due timestamptz NOT NULL,next_update timestamptz NOT NULL,
 evidence text NOT NULL,reason text NOT NULL,version integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ops_current ON ops_cases(area,reference) WHERE state<>'closed';
CREATE TABLE ops_returns(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),receipt uuid NOT NULL REFERENCES commerce_receipts(id),
 maker uuid NOT NULL REFERENCES admin_users(id),checker uuid REFERENCES admin_users(id),amount bigint NOT NULL CHECK(amount>0),
 evidence text NOT NULL UNIQUE,reason text NOT NULL,posting uuid UNIQUE REFERENCES journals(id),state text NOT NULL DEFAULT 'pending',
 created_at timestamptz NOT NULL DEFAULT now(),CHECK(maker<>checker)
);
CREATE UNIQUE INDEX ops_one_pending ON ops_returns(receipt) WHERE state='pending';
CREATE TABLE ops_history(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),actor uuid NOT NULL REFERENCES admin_users(id),area text NOT NULL,
 subject uuid NOT NULL,action text NOT NULL,reason text NOT NULL,before_value jsonb,after_value jsonb,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TRIGGER ops_history_locked BEFORE UPDATE OR DELETE ON ops_history FOR EACH ROW EXECUTE FUNCTION commerce_locked();
CREATE TRIGGER receipt_history_locked BEFORE UPDATE OR DELETE ON commerce_receipts FOR EACH ROW EXECUTE FUNCTION commerce_locked();
