-- Append-only grants for isolated subscription rehearsals. Never a billing ledger.
CREATE TABLE business_books.sandbox_access (
 company uuid NOT NULL REFERENCES business_books.config(company),
 version integer NOT NULL CHECK(version>0),
 actor uuid NOT NULL REFERENCES public.users(id),
 credential uuid REFERENCES public.business_api_keys(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz,
 PRIMARY KEY(company,version),
 CHECK((credential IS NULL AND expires_at IS NULL) OR
       (credential IS NOT NULL AND expires_at IS NOT NULL AND expires_at>created_at))
);
ALTER TABLE business_books.sandbox_access ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.sandbox_access FROM PUBLIC;
CREATE TRIGGER immutable_sandbox_access BEFORE UPDATE OR DELETE ON business_books.sandbox_access
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
