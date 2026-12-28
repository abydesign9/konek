-- New invoices reference an immutable earlier document. No destructive rewrite.
ALTER TABLE business_books.documents
 ADD COLUMN replaces uuid,
 ADD CONSTRAINT books_replacement_parent FOREIGN KEY(company,replaces) REFERENCES business_books.documents(company,id),
 ADD CONSTRAINT one_replacement UNIQUE(company,replaces),
 ADD CONSTRAINT books_replacement_type CHECK(replaces IS NULL OR
   (kind='invoice' AND replaces<>id AND source IS NULL AND series IS NULL AND balance_quote IS NULL AND milestone_quote IS NULL)),
 ADD COLUMN refunded bigint NOT NULL DEFAULT 0 CHECK(refunded>=0 AND refunded<=credited);
ALTER TABLE business_books.payments ADD CONSTRAINT refund_payment_scope UNIQUE(company,document,id);
CREATE TABLE business_books.refunds (
 company uuid NOT NULL, document uuid NOT NULL, payment uuid NOT NULL, credit uuid NOT NULL,
 number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 amount bigint NOT NULL CHECK(amount BETWEEN 1 AND 9000000000000),
 issued_by uuid NOT NULL REFERENCES public.users(id), reference text NOT NULL CHECK(length(trim(reference)) BETWEEN 1 AND 100),
 reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 300),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,credit), UNIQUE(company,reference),
 FOREIGN KEY(company,document,payment) REFERENCES business_books.payments(company,document,id),
 FOREIGN KEY(company,document,credit) REFERENCES business_books.credit_notes(company,document,id)
);
CREATE INDEX books_refund_payment ON business_books.refunds(company,payment);
ALTER TABLE business_books.refunds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.refunds FROM PUBLIC;
CREATE TRIGGER immutable_refunds BEFORE UPDATE OR DELETE ON business_books.refunds
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
