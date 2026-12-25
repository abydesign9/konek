INSERT INTO service_controls(service) VALUES ('business_distributions');
CREATE TABLE distribution_eligibility (
  business_id uuid NOT NULL REFERENCES business_accounts(id),
  actor_id uuid NOT NULL REFERENCES users(id),
  cohort text NOT NULL CHECK(cohort IN ('internal','invited','public')),
  max_ngn_minor bigint NOT NULL CHECK(max_ngn_minor>0),
  valid_until timestamptz NOT NULL,
  revoked_at timestamptz,
  PRIMARY KEY(business_id,actor_id)
);
-- Reinstatement cannot reactivate old grants or unsubmitted payment work.
CREATE FUNCTION invalidate_distribution_grants() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE distribution_eligibility SET revoked_at=now() WHERE business_id=OLD.business_account_id AND actor_id=OLD.user_id AND revoked_at IS NULL;
  UPDATE recurring_distributions SET active=false,updated_at=now() WHERE business_account_id=OLD.business_account_id AND created_by=OLD.user_id AND active;
  UPDATE bulk_batches SET status='revoked' WHERE business_account_id=OLD.business_account_id AND uploaded_by=OLD.user_id AND status='validated';
  RETURN NEW;
END $$;
CREATE TRIGGER invalidate_distribution_grants AFTER UPDATE OF role,status ON business_team_members
 FOR EACH ROW WHEN (OLD.status='active' AND (NEW.status<>'active' OR NEW.role IS DISTINCT FROM OLD.role))
 EXECUTE FUNCTION invalidate_distribution_grants();
