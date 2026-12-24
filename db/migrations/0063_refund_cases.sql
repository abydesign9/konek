-- Only a separately verified reconciliation process may populate this table.
-- No public or admin endpoint accepts a provider confirmation.
CREATE TABLE confirmed_returns (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  txn_id uuid NOT NULL REFERENCES transactions(id),
  provider text NOT NULL, provider_ref text NOT NULL, event_ref text NOT NULL,
  owner_id uuid NOT NULL REFERENCES users(id), currency char(3) NOT NULL,
  amount_minor bigint NOT NULL CHECK(amount_minor > 0),
  kind text NOT NULL CHECK(kind IN ('chargeback','external_refund')),
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(provider,event_ref)
);
CREATE INDEX confirmed_returns_txn ON confirmed_returns(txn_id);
CREATE TABLE refund_cases (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  txn_id uuid NOT NULL REFERENCES transactions(id),
  original_journal uuid NOT NULL REFERENCES journals(id),
  wallet_id uuid NOT NULL REFERENCES ledger_accounts(id),
  owner_id uuid NOT NULL REFERENCES users(id),
  currency char(3) NOT NULL, amount_minor bigint NOT NULL CHECK(amount_minor>0),
  reason text NOT NULL, evidence text NOT NULL UNIQUE,
  destination text NOT NULL CHECK(destination IN ('wallet','chargeback','external_refund')),
  confirmation_id uuid UNIQUE REFERENCES confirmed_returns(id),
  requested_by uuid NOT NULL REFERENCES admin_users(id),
  approved_by uuid REFERENCES admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(), approved_at timestamptz,
  journal_id uuid UNIQUE REFERENCES journals(id),
  CHECK (requested_by IS DISTINCT FROM approved_by),
  CHECK ((approved_at IS NULL) = (approved_by IS NULL)),
  CHECK ((destination='wallet') = (confirmation_id IS NULL)),
  CHECK ((journal_id IS NOT NULL) = (destination='wallet' AND approved_by IS NOT NULL))
);
CREATE UNIQUE INDEX refund_one_pending ON refund_cases(txn_id) WHERE approved_by IS NULL;
CREATE INDEX refund_cases_txn ON refund_cases(txn_id);
