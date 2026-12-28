-- Test email runs never enter notification_campaigns, which is read by the sender.
CREATE TABLE admin_email_rehearsals (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 120),
 author uuid NOT NULL REFERENCES admin_users,
 due timestamptz NOT NULL, fee_minor integer NOT NULL CHECK(fee_minor>0),
 budget_minor bigint NOT NULL CHECK(budget_minor>0),
 reviewed_count integer NOT NULL CHECK(reviewed_count>0),
 audience_key text NOT NULL,
 state text NOT NULL DEFAULT 'scheduled' CHECK(state IN ('scheduled','cancelled','simulated')),
 created_at timestamptz NOT NULL DEFAULT now(), decided_at timestamptz
);
CREATE UNIQUE INDEX scheduled_email_once ON admin_email_rehearsals (author,lower(title),due) WHERE state='scheduled';
CREATE TABLE agent_address_requests (
 agent uuid PRIMARY KEY REFERENCES agents,
 requested_by uuid NOT NULL REFERENCES admin_users,
 message_id uuid UNIQUE NOT NULL REFERENCES notifications,
 requested_at timestamptz NOT NULL DEFAULT now(),
 verification uuid REFERENCES user_verifications,
 attached_by uuid REFERENCES admin_users,
 verified_at timestamptz,
 CHECK((verification IS NULL)=(attached_by IS NULL) AND (verification IS NULL)=(verified_at IS NULL))
);
-- Both Admin decision endpoints must check the same proof at activation.
CREATE FUNCTION check_agent_proof() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.status<>'active' AND NEW.status='active' AND EXISTS(
    SELECT 1 FROM agent_address_requests a WHERE a.agent=NEW.id AND NOT EXISTS(
     SELECT 1 FROM user_verifications v JOIN users u ON u.id=v.user_id
     WHERE v.id=a.verification AND v.user_id=NEW.user_id AND v.method='proof_of_address'
      AND v.verified_at=a.verified_at AND v.identity_generation=u.identity_generation
      AND v.status='verified' AND (v.expires_at IS NULL OR v.expires_at>now()))) THEN
   RAISE EXCEPTION 'Address proof required' USING ERRCODE='P1017';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER check_agent_activation BEFORE UPDATE OF status ON agents
 FOR EACH ROW EXECUTE FUNCTION check_agent_proof();
