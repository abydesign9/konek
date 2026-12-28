CREATE TABLE agent_order_rates (
 agent uuid NOT NULL REFERENCES agents,revision integer NOT NULL CHECK(revision>0),
 ngn_minor integer CHECK(ngn_minor>0),actor uuid NOT NULL REFERENCES admin_users,
 effective_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(agent,revision)
);
CREATE TRIGGER agent_rate_history BEFORE UPDATE OR DELETE ON agent_order_rates
 FOR EACH ROW EXECUTE FUNCTION protect_admin_review_history();
ALTER TABLE agent_commissions ADD COLUMN rate_revision integer,
 ADD CONSTRAINT original_agent_rate FOREIGN KEY(agent_id,rate_revision) REFERENCES agent_order_rates(agent,revision);

-- Unknown sources remain unattributed. Only imported signup evidence may
-- populate this table. Avoid retroactive inference from a name or an email.
CREATE TABLE admin_signup_sources (
 member uuid PRIMARY KEY REFERENCES users,
 channel text NOT NULL CHECK(channel IN ('Campus','Affiliate','Community','Direct')),
 evidence text NOT NULL UNIQUE CHECK(length(evidence) BETWEEN 1 AND 128)
);
CREATE TRIGGER immutable_signup_source BEFORE UPDATE OR DELETE ON admin_signup_sources
 FOR EACH ROW EXECUTE FUNCTION protect_admin_review_history();
