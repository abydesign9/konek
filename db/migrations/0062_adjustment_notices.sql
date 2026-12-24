-- New adjustments only. Historical push acceptance cannot be inferred.
CREATE TABLE adjustment_notices (
  reference uuid PRIMARY KEY REFERENCES payout_adjustments(reference),
  notification_id uuid UNIQUE REFERENCES notifications(id),
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','sending','accepted','suppressed','review')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  due_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (state NOT IN ('sending','accepted') OR notification_id IS NOT NULL)
);
CREATE INDEX adjustment_notices_due ON adjustment_notices(due_at,reference)
  WHERE state IN ('pending','sending');
