-- Validate future postings without rewriting historical entries.
CREATE UNIQUE INDEX ledger_account_currency ON ledger_accounts(id,currency);
ALTER TABLE ledger_entries ADD CONSTRAINT ledger_account_currency_match
 FOREIGN KEY(account_id,currency) REFERENCES ledger_accounts(id,currency) NOT VALID;

CREATE TABLE financial_reviews (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 provider text NOT NULL, reference text NOT NULL, reason text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz,
 UNIQUE(provider,reference,reason)
);
CREATE TABLE refund_requests (
 txn_id uuid PRIMARY KEY REFERENCES transactions(id),
 requested_by uuid NOT NULL REFERENCES admin_users(id),
 approved_by uuid REFERENCES admin_users(id),
 amount_minor bigint NOT NULL CHECK(amount_minor > 0), currency char(3) NOT NULL,
 owner_id uuid NOT NULL, original_journal uuid REFERENCES journals(id),
 created_at timestamptz NOT NULL DEFAULT now(), approved_at timestamptz,
 CHECK (requested_by IS DISTINCT FROM approved_by)
);
CREATE TABLE payout_adjustments (
 reference uuid PRIMARY KEY REFERENCES payout_attempts(reference),
 outcome text NOT NULL CHECK(outcome IN ('returned','reversed')),
 provider text NOT NULL, event_ref text NOT NULL,
 journal_id uuid NOT NULL UNIQUE REFERENCES journals(id),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(provider,event_ref)
);
