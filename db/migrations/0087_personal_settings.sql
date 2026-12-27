CREATE SCHEMA IF NOT EXISTS raviion_personal;
REVOKE ALL ON SCHEMA raviion_personal FROM PUBLIC;
CREATE TABLE IF NOT EXISTS raviion_personal.settings (
  owner_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  setting text NOT NULL CHECK (setting IN ('layout','budget','goal','currency')),
  value jsonb NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  PRIMARY KEY(owner_id,setting)
);
REVOKE ALL ON raviion_personal.settings FROM PUBLIC;
ALTER TABLE raviion_personal.settings ENABLE ROW LEVEL SECURITY;
