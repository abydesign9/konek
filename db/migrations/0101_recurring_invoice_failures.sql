-- One durable explanation for each distinct obstruction to a due cycle.
-- A later successful child invoice resolves the history without rewriting it.
CREATE TABLE business_books.generation_failures (
 company uuid NOT NULL, series uuid NOT NULL, cycle date NOT NULL,
 reason text NOT NULL CHECK(reason IN ('dispute','archived','contact_changed','invalid_due')),
 actor uuid NOT NULL REFERENCES public.users(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,series,cycle,reason),
 FOREIGN KEY(company,series) REFERENCES business_books.documents(company,id)
);
ALTER TABLE business_books.generation_failures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.generation_failures FROM PUBLIC;
CREATE TRIGGER immutable_generation_failures BEFORE UPDATE OR DELETE ON business_books.generation_failures
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
