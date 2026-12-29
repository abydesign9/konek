-- Only new signups are assigned a single product. Existing identities and
-- company memberships retain their original IDs, history and constraints.
CREATE TABLE IF NOT EXISTS raviion_personal.portal_accounts (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  product text NOT NULL CHECK (product IN ('personal','business')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE raviion_personal.portal_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON raviion_personal.portal_accounts FROM PUBLIC;
