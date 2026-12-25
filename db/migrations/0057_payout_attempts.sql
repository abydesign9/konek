-- One original instruction per request. Existing transactions remain authoritative
-- for historical instructions. Never infer a provider outcome from elapsed time.
CREATE TABLE payout_attempts (
  reference uuid PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('withdrawal', 'business')),
  owner_id uuid NOT NULL,
  actor_id uuid NOT NULL REFERENCES users(id),
  request_key text NOT NULL,
  destination_id uuid NOT NULL,
  provider text NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency char(3) NOT NULL CHECK (currency = 'NGN'),
  wallet_id uuid NOT NULL REFERENCES ledger_accounts(id),
  reserve_id uuid NOT NULL REFERENCES ledger_accounts(id),
  hold_id uuid NOT NULL UNIQUE REFERENCES journals(id),
  provider_ref text,
  state text NOT NULL CHECK (state IN ('submitted','unknown','pending','paid','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  checked_at timestamptz NOT NULL DEFAULT now(),
  escalated_at timestamptz,
  UNIQUE(kind, owner_id, request_key),
  UNIQUE(provider, provider_ref)
);
CREATE INDEX payout_attempts_due ON payout_attempts(checked_at)
  WHERE state IN ('submitted','pending','unknown');
