-- Verification contains no PIN, clear subscriber ID or returned token.
CREATE TABLE bill_checks (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id uuid NOT NULL REFERENCES users(id),
  vendor text NOT NULL,
  binding text NOT NULL,
  valid_until timestamptz NOT NULL DEFAULT now()+interval '5 minutes',
  txn_id uuid UNIQUE REFERENCES transactions(id)
);
CREATE INDEX bill_check_expiry ON bill_checks(valid_until) WHERE txn_id IS NULL;
CREATE TABLE supplier_case_owners (
  txn_id uuid NOT NULL REFERENCES transactions(id),
  reason text NOT NULL,
  assigned_to uuid NOT NULL REFERENCES admin_users(id),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(txn_id,reason)
);
-- The financial record determines whether a case is open. Staff cannot mark it paid.
CREATE VIEW open_supplier_cases AS
SELECT t.id AS txn_id, t.type, t.currency,t.amount_minor,
  CASE WHEN x.credited_at IS NOT NULL THEN 'finance_review'
       WHEN x.cancelled_at IS NOT NULL THEN 'credit_pending'
       WHEN x.requested_at IS NOT NULL THEN 'cancel_pending'
       WHEN t.status='delivered' THEN 'missing_token'
       WHEN t.vendor_ref IS NULL THEN 'missing_reference' ELSE 'delivery_pending' END AS reason,
  COALESCE(x.credited_at,x.cancelled_at,x.requested_at,t.created_at) AS since
FROM transactions t LEFT JOIN esim_cancellations x ON x.txn_id=t.id
WHERE t.type IN ('esim','airtime','data','electricity','cable')
  AND ((t.status IN ('pending_vendor','initiated') AND t.created_at<=now()-interval '5 minutes')
    OR (t.status='delivered' AND x.refund_journal IS NULL AND
        (x.credited_at IS NOT NULL OR COALESCE(x.cancelled_at,x.requested_at)<=now()-interval '5 minutes'))
    OR (t.type='electricity' AND t.status='delivered' AND t.recipient->>'meterType'='prepaid' AND NULLIF(t.token,'') IS NULL));
CREATE INDEX connectivity_owner_history ON transactions(user_id,type,created_at DESC)
  WHERE type IN ('esim','airtime','data','electricity','cable');
