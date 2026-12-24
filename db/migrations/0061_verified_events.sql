ALTER TABLE webhook_events ADD COLUMN delivery_key text, ADD COLUMN processing_at timestamptz;
CREATE UNIQUE INDEX webhook_delivery_key ON webhook_events(vendor,delivery_key);
ALTER TABLE financial_reviews ADD COLUMN assigned_team text NOT NULL DEFAULT 'finance',
  ADD COLUMN due_at timestamptz NOT NULL DEFAULT (now() + interval '1 day');
