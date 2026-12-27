ALTER TABLE business_books.contacts
 ADD COLUMN assigned_employee uuid REFERENCES public.business_employees(id),
 ADD COLUMN merged_into uuid,
 ADD COLUMN tax_envelope jsonb,
 ADD COLUMN tax_suffix text,
 ADD CONSTRAINT books_merge_target FOREIGN KEY(company,merged_into) REFERENCES business_books.contacts(company,id),
 ADD CONSTRAINT books_merge_not_self CHECK(merged_into IS NULL OR (merged_into<>id AND archived AND kind='customer')),
 ADD CONSTRAINT books_tax_pair CHECK((tax_envelope IS NULL)=(tax_suffix IS NULL));
CREATE INDEX books_customer_alias ON business_books.contacts(company,merged_into) WHERE merged_into IS NOT NULL;
CREATE TABLE business_books.customer_files(
 company uuid NOT NULL, contact uuid NOT NULL, id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), actor uuid NOT NULL REFERENCES public.users(id),
 payload jsonb NOT NULL, size_bytes integer NOT NULL CHECK(size_bytes BETWEEN 1 AND 32768),
 PRIMARY KEY(company,id), FOREIGN KEY(company,contact) REFERENCES business_books.contacts(company,id)
);
ALTER TABLE business_books.customer_files ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.customer_files FROM PUBLIC;
