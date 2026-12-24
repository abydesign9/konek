-- No deployment can activate an external handoff. Only the isolated fixture role
-- receives the internal tuition policy. Lender referrals start off everywhere.
INSERT INTO service_controls(service,mode) VALUES
 ('education',CASE WHEN current_database()='konek_synthetic' AND current_user='konek_fixture'
 AND inet_server_addr() IS NULL THEN 'internal' ELSE 'off' END),
 ('education_referrals','off');
CREATE TABLE education_referrals (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), student uuid NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now(), withdrawn_at timestamptz
);
CREATE UNIQUE INDEX education_one_referral ON education_referrals(student) WHERE withdrawn_at IS NULL;
