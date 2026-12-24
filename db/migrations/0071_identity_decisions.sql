-- Preserve historical proof. A renewal starts a new generation, never a new customer.
ALTER TABLE users ADD COLUMN identity_generation integer NOT NULL DEFAULT 0,
  ADD COLUMN identity_valid_until timestamptz;
ALTER TABLE user_verifications ADD COLUMN identity_generation integer NOT NULL DEFAULT 0;
ALTER TABLE kyc_documents ADD COLUMN identity_generation integer NOT NULL DEFAULT 0;
CREATE TABLE identity_renewals (
  user_id uuid NOT NULL REFERENCES users(id),
  generation integer NOT NULL,
  consent_version text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  previous_tier smallint NOT NULL,
  previous_expiry timestamptz,
  PRIMARY KEY (user_id,generation)
);

-- A negative decision outranks an expired grant. Evaluate deadlines at use time.
CREATE FUNCTION identity_state(u users) RETURNS text LANGUAGE sql VOLATILE AS $$
 SELECT CASE
   WHEN u.kyc_status='rejected' OR EXISTS (
     SELECT 1 FROM user_verifications v WHERE v.user_id=u.id AND v.status='rejected'
   ) THEN 'rejected'
   WHEN u.kyc_status='manual_review' OR EXISTS (
     SELECT 1 FROM risk_flags r WHERE r.user_id=u.id AND NOT r.resolved AND r.flag IN ('duplicate_photo','kyc_fraud')
   ) THEN 'manual_review'
   WHEN u.kyc_status='expired' OR u.identity_valid_until<=clock_timestamp() OR EXISTS (
     SELECT 1 FROM user_verifications v WHERE v.user_id=u.id AND v.identity_generation=u.identity_generation
       AND (v.status='expired' OR (v.status='verified' AND v.expires_at<=clock_timestamp()))
   ) THEN 'expired'
   ELSE u.kyc_status END
$$;

CREATE FUNCTION identity_tier(u users) RETURNS smallint LANGUAGE sql VOLATILE AS $$
 SELECT CASE WHEN u.status='active' AND identity_state(u)='verified' THEN u.kyc_tier ELSE 0::smallint END
$$;

CREATE VIEW identity_access AS
 SELECT u.id, u.status, u.country_code, u.identity_generation, u.full_name, u.email,
   identity_tier(u) AS kyc_tier, identity_state(u) AS kyc_status,
   LEAST(u.identity_valid_until,(SELECT min(v.expires_at) FROM user_verifications v
     WHERE v.user_id=u.id AND v.identity_generation=u.identity_generation AND v.status='verified')) AS valid_until,
   u.bvn_verified, u.nin_verified, u.liveness_verified
 FROM users u;
