CREATE TABLE card_issue_exceptions (
  instruction uuid PRIMARY KEY REFERENCES card_instructions(id),
  requester uuid NOT NULL REFERENCES users(id),
  request_reason text NOT NULL CHECK (length(request_reason) BETWEEN 8 AND 300),
  reviewer uuid REFERENCES admin_users(id),
  decision text CHECK (decision IN ('approved','rejected')),
  decision_reason text CHECK (length(decision_reason) BETWEEN 8 AND 300),
  decided_at timestamptz,
  CHECK ((reviewer IS NULL AND decision IS NULL AND decision_reason IS NULL AND decided_at IS NULL)
      OR (reviewer IS NOT NULL AND decision IS NOT NULL AND decision_reason IS NOT NULL AND decided_at IS NOT NULL))
);
