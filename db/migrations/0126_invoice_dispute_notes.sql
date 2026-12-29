CREATE TABLE business_books.dispute_notes(
 company uuid NOT NULL,
 document uuid NOT NULL,
 request uuid NOT NULL,
 actor uuid NOT NULL REFERENCES public.users(id),
 event text NOT NULL CHECK(event IN ('dispute','resolve')),
 note jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,request),
 FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id),
 FOREIGN KEY(company,request) REFERENCES business_books.actions(company,request) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX dispute_timeline ON business_books.dispute_notes(company,document,created_at DESC);
ALTER TABLE business_books.dispute_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.dispute_notes FROM PUBLIC;
CREATE TRIGGER immutable_dispute_notes BEFORE UPDATE OR DELETE ON business_books.dispute_notes
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
