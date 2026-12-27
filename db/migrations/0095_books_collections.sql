ALTER TABLE business_books.documents
 ADD COLUMN request_expires_at timestamptz,
 ADD COLUMN reminder_days integer[] NOT NULL DEFAULT '{}',
 ADD COLUMN reminder_user uuid REFERENCES public.users(id),
 ADD CONSTRAINT books_reminder_days CHECK(reminder_days <@ ARRAY[-7,-3,0,3,7,14,30] AND cardinality(reminder_days)<=7),
 ADD CONSTRAINT books_request_scope CHECK (
   (kind='invoice' OR (request_expires_at IS NULL AND reminder_user IS NULL AND cardinality(reminder_days)=0))
   AND (reminder_user IS NULL OR (request_expires_at IS NOT NULL AND link_digest IS NOT NULL)));
CREATE INDEX books_due_reminders ON business_books.documents(due)
 WHERE kind='invoice' AND state='issued' AND cardinality(reminder_days)>0;
CREATE TABLE business_books.reminder_events(
 company uuid NOT NULL, document uuid NOT NULL, day_offset integer NOT NULL,
 outcome text NOT NULL CHECK(outcome IN ('delivered','no consent','inactive recipient','link unavailable','disputed','paused')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,document,day_offset,outcome),
 FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id)
);
ALTER TABLE business_books.reminder_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.reminder_events FROM PUBLIC;
CREATE TRIGGER immutable_reminder_history BEFORE UPDATE OR DELETE ON business_books.reminder_events
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
