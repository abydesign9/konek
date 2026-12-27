CREATE TABLE raviion_personal.cac_drafts (
  owner_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  envelope jsonb NOT NULL,
  version uuid NOT NULL DEFAULT uuid_generate_v4(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON raviion_personal.cac_drafts FROM PUBLIC;
ALTER TABLE raviion_personal.cac_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_accounts ADD COLUMN brand_name text CHECK (char_length(brand_name) BETWEEN 2 AND 80);
