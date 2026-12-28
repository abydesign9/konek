-- Additive. Prior documents remain issued and prior schedules stay manual.
ALTER TABLE business_books.documents
 ADD COLUMN draft_revision integer NOT NULL DEFAULT 1 CHECK(draft_revision>0),
 ADD COLUMN sent_at timestamptz,
 ADD COLUMN cancelled_reason text,
 ADD COLUMN auto_issuer uuid REFERENCES public.users(id),
 ADD COLUMN auto_due_days integer CHECK(auto_due_days BETWEEN 0 AND 365),
 ADD COLUMN guest_digest text,
 ADD COLUMN guest_slot uuid,
 ADD CHECK ((auto_issuer IS NULL)=(auto_due_days IS NULL)),
 ADD CHECK ((guest_digest IS NULL)=(guest_slot IS NULL));
CREATE INDEX books_auto_due ON business_books.documents(next_issue,company,id)
 WHERE auto_issuer IS NOT NULL AND repeat_state='active';

-- This is a separate, temporary test grant. No signed-in tester is impersonated.
CREATE TABLE raviion_demo.guest_invoice_events (
 LIKE raviion_demo.invoice_events INCLUDING DEFAULTS INCLUDING IDENTITY INCLUDING CONSTRAINTS,
 PRIMARY KEY(company,document,tester,reference),
 UNIQUE(company,document,tester,reverses), UNIQUE(company,document,tester,resolves),
 FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id),
 FOREIGN KEY(company,document,tester,reverses) REFERENCES raviion_demo.guest_invoice_events(company,document,tester,reference),
 FOREIGN KEY(company,document,tester,resolves) REFERENCES raviion_demo.guest_invoice_events(company,document,tester,reference)
);
ALTER TABLE raviion_demo.guest_invoice_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON raviion_demo.guest_invoice_events FROM PUBLIC;
CREATE TRIGGER immutable_guest_test BEFORE UPDATE OR DELETE ON raviion_demo.guest_invoice_events
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
CREATE TABLE raviion_demo.document_dispatch (
 company uuid NOT NULL,document uuid NOT NULL,request uuid NOT NULL,actor uuid NOT NULL REFERENCES public.users(id),
 channel text NOT NULL CHECK(channel IN ('email','whatsapp')), payment uuid,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(company,request),
 FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id),
 FOREIGN KEY(company,document,payment) REFERENCES business_books.payments(company,document,id)
);
ALTER TABLE raviion_demo.document_dispatch ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON raviion_demo.document_dispatch FROM PUBLIC;
CREATE TRIGGER immutable_dispatch BEFORE UPDATE OR DELETE ON raviion_demo.document_dispatch
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();

ALTER TABLE business_books.documents ADD COLUMN receipt_only boolean NOT NULL DEFAULT false;
CREATE TABLE business_books.invoice_corrections (
 company uuid NOT NULL, document uuid NOT NULL, actor uuid NOT NULL REFERENCES public.users(id),
 revision integer NOT NULL CHECK(revision>0), field text NOT NULL CHECK(field IN ('customerOrder','deliveryTerms')),
 value text NOT NULL CHECK(length(value) BETWEEN 1 AND 300), reason text NOT NULL CHECK(length(reason) BETWEEN 1 AND 300),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(company,document,revision),
 FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id)
);
ALTER TABLE business_books.invoice_corrections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.invoice_corrections FROM PUBLIC;
CREATE TRIGGER immutable_correction BEFORE UPDATE OR DELETE ON business_books.invoice_corrections
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
