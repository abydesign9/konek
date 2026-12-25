CREATE TABLE admin_sessions (
 id uuid PRIMARY KEY,
 admin_id uuid NOT NULL REFERENCES admin_users(id),
 user_id uuid NOT NULL REFERENCES users(id),
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz
);
CREATE INDEX admin_sessions_active ON admin_sessions(admin_id) WHERE revoked_at IS NULL;
CREATE FUNCTION revoke_changed_admin_sessions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE admin_sessions SET revoked_at=now() WHERE admin_id=NEW.id AND revoked_at IS NULL;
  RETURN NEW;
END;
$$;
CREATE TRIGGER revoke_changed_admin_sessions AFTER UPDATE OF role,active,email ON admin_users
 FOR EACH ROW WHEN (OLD.role IS DISTINCT FROM NEW.role OR OLD.active IS DISTINCT FROM NEW.active OR OLD.email IS DISTINCT FROM NEW.email)
 EXECUTE FUNCTION revoke_changed_admin_sessions();

CREATE TABLE business_funding_receipts (
 business_id uuid NOT NULL REFERENCES business_accounts(id),
 owner_id uuid NOT NULL REFERENCES users(id),
 request_key text NOT NULL,
 amount_minor bigint NOT NULL CHECK (amount_minor>0),
 currency char(3) NOT NULL,
 journal_id uuid NOT NULL UNIQUE REFERENCES journals(id),
 PRIMARY KEY (owner_id,request_key)
);
