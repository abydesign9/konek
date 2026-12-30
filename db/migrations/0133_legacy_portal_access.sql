-- Empty by default. Only a reviewed legacy business identity can retain personal access.
CREATE TABLE raviion_personal.legacy_personal_access (
  user_id uuid PRIMARY KEY REFERENCES raviion_personal.portal_accounts(user_id) ON DELETE CASCADE,
  granted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE raviion_personal.legacy_personal_access ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON raviion_personal.legacy_personal_access FROM PUBLIC;
DO $$ DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('REVOKE ALL ON raviion_personal.legacy_personal_access FROM %I',r);
    END IF;
  END LOOP;
END $$;
