-- Existing rows start at version one. Preserve issued document and receipt snapshots.
ALTER TABLE business_books.contacts
  ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  ADD COLUMN updated_at timestamptz,
  ADD COLUMN updated_by uuid REFERENCES public.users(id);
