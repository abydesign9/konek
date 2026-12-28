CREATE TABLE business_books.quote_files (
 company uuid NOT NULL, document uuid NOT NULL, id uuid NOT NULL,
 actor uuid NOT NULL REFERENCES public.users(id), request uuid NOT NULL,
 label text NOT NULL CHECK(length(trim(label)) BETWEEN 1 AND 90),
 shared boolean NOT NULL DEFAULT false, payload jsonb NOT NULL, mime text NOT NULL,
 size_bytes integer NOT NULL CHECK(size_bytes BETWEEN 1 AND 2097152),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,id), UNIQUE(company,request),
 FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id),
 CHECK(mime IN ('image/jpeg','image/png','application/pdf','text/plain')),
 CHECK(NOT shared OR mime='text/plain'), CHECK(mime<>'text/plain' OR size_bytes<=32768)
);
CREATE TABLE business_books.quote_file_withdrawals(
 company uuid NOT NULL, file uuid NOT NULL, actor uuid NOT NULL REFERENCES public.users(id),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(company,file),
 FOREIGN KEY(company,file) REFERENCES business_books.quote_files(company,id)
);
CREATE INDEX books_quote_files ON business_books.quote_files(company,document);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['quote_files','quote_file_withdrawals'] LOOP
 EXECUTE format('ALTER TABLE business_books.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('REVOKE ALL ON business_books.%I FROM PUBLIC',t);
 EXECUTE format('CREATE TRIGGER immutable_entry BEFORE UPDATE OR DELETE ON business_books.%I FOR EACH ROW EXECUTE FUNCTION public.commerce_locked()',t);
 END LOOP;
END $$;

-- Store each normalized raster once per workspace. New documents pin its digest.
CREATE TABLE business_books.document_logos (
 company uuid REFERENCES business_books.config(company), digest text NOT NULL,
 png text NOT NULL CHECK(length(png) BETWEEN 1 AND 45000),
 PRIMARY KEY(company,digest)
);
ALTER TABLE business_books.document_logos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.document_logos FROM PUBLIC;
CREATE TRIGGER immutable_logos BEFORE UPDATE OR DELETE ON business_books.document_logos
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
