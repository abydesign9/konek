-- A contact number is not a verified sign-in or account recovery credential.
CREATE TABLE raviion_personal.contact (
  owner_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  phone text NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{7,14}$')
);
ALTER TABLE raviion_personal.contact ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON raviion_personal.contact FROM PUBLIC;
