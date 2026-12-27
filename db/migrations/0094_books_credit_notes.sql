ALTER TABLE business_books.documents
 ADD COLUMN credited bigint NOT NULL DEFAULT 0,
 ADD CONSTRAINT books_credit_limit CHECK (credited >= 0 AND credited <= total-paid AND (kind='invoice' OR credited=0));
CREATE TABLE business_books.credit_notes (
 company uuid NOT NULL, id uuid DEFAULT uuid_generate_v4(),
 number bigint GENERATED ALWAYS AS IDENTITY UNIQUE, document uuid NOT NULL,
 amount bigint NOT NULL CHECK(amount BETWEEN 1 AND 9000000000000),
 reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 300),
 actor uuid NOT NULL REFERENCES public.users(id),
 reverses uuid, created_at timestamptz NOT NULL DEFAULT now(),
 balance_after bigint NOT NULL CHECK(balance_after>=0),
 PRIMARY KEY(company,id), UNIQUE(company,document,id), UNIQUE(company,reverses),
 FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id),
 FOREIGN KEY(company,document,reverses) REFERENCES business_books.credit_notes(company,document,id)
);
ALTER TABLE business_books.credit_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.credit_notes FROM PUBLIC;
CREATE TRIGGER immutable_credit_notes BEFORE UPDATE OR DELETE ON business_books.credit_notes
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
