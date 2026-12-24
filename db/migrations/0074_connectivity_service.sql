-- Explicit simulation records only. No historical profile is enrolled automatically.
CREATE TABLE esim_lab_profiles (
  txn_id uuid PRIMARY KEY REFERENCES esims(txn_id),
  provider text NOT NULL CHECK(provider IN ('mock_vtu','mock_vtu_2')),
  order_ref text NOT NULL,
  revealed_at timestamptz,
  UNIQUE(provider,order_ref)
);
CREATE TABLE esim_cancellations (
  txn_id uuid PRIMARY KEY REFERENCES esims(txn_id),
  request_id uuid UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
  provider text NOT NULL,
  order_ref text NOT NULL,
  original_journal uuid NOT NULL REFERENCES journals(id),
  amount_minor bigint NOT NULL CHECK(amount_minor>0),
  currency text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  credit_ref text UNIQUE,
  credited_at timestamptz,
  refund_journal uuid UNIQUE REFERENCES journals(id),
  CHECK ((credit_ref IS NULL)=(credited_at IS NULL)),
  CHECK (credited_at IS NULL OR cancelled_at IS NOT NULL),
  CHECK (refund_journal IS NULL OR credited_at IS NOT NULL),
  UNIQUE(provider,order_ref)
);
CREATE TABLE esim_additions (
  txn_id uuid PRIMARY KEY REFERENCES transactions(id),
  original_id uuid NOT NULL REFERENCES esims(txn_id),
  added_mb bigint NOT NULL CHECK(added_mb>0),
  before_mb bigint NOT NULL,
  UNIQUE(original_id,before_mb)
);
CREATE TABLE bill_favourites (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id uuid NOT NULL REFERENCES users(id),
  source_id uuid NOT NULL REFERENCES transactions(id),
  consent_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(owner_id,source_id)
);
