-- Keep the source file and the supporting review separate from existing approvals.
CREATE TABLE commerce_memos(
 run uuid PRIMARY KEY REFERENCES commerce_runs(id), body text NOT NULL, fingerprint text NOT NULL
);
CREATE TRIGGER commerce_memo_locked BEFORE UPDATE OR DELETE ON commerce_memos FOR EACH ROW EXECUTE FUNCTION commerce_locked();
CREATE TABLE commerce_reads(
 run uuid REFERENCES commerce_runs(id), reviewer uuid REFERENCES users(id), version text NOT NULL,
 read_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(run,reviewer)
);
CREATE TABLE commerce_reminders(
 invoice uuid REFERENCES commerce_invoices(id), subscriber uuid REFERENCES users(id),
 token_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(invoice,subscriber)
);
CREATE TABLE ops_restrictions(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),company uuid NOT NULL REFERENCES business_accounts(id),
 category text NOT NULL, restriction text NOT NULL, evidence text NOT NULL, review_at timestamptz NOT NULL,
 maker uuid NOT NULL REFERENCES admin_users(id), released_by uuid REFERENCES admin_users(id),
 created_at timestamptz NOT NULL DEFAULT now(),CHECK(maker<>released_by)
);
CREATE UNIQUE INDEX ops_one_restriction ON ops_restrictions(company,category) WHERE released_by IS NULL;
CREATE TABLE ops_policies(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), company uuid NOT NULL REFERENCES business_accounts(id),
 service text NOT NULL CHECK(service IN ('invoices','payroll')), route text NOT NULL, cohort text NOT NULL CHECK(cohort='internal'),
 version integer NOT NULL, ceiling bigint NOT NULL CHECK(ceiling>0),fee bigint NOT NULL CHECK(fee>=0),
 enabled boolean NOT NULL, notice text NOT NULL, maker uuid NOT NULL REFERENCES admin_users(id),
 checker uuid REFERENCES admin_users(id),state text NOT NULL DEFAULT 'pending',
 created_at timestamptz NOT NULL DEFAULT now(),CHECK(maker<>checker),UNIQUE(company,service,version)
);
CREATE UNIQUE INDEX ops_pending_policy ON ops_policies(company,service) WHERE state='pending';
CREATE TABLE ops_route_requests(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),route text NOT NULL,kind text NOT NULL,evidence text NOT NULL,
 actor uuid NOT NULL REFERENCES admin_users(id),state text NOT NULL DEFAULT 'open',created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ops_active_route_request ON ops_route_requests(route,kind) WHERE state='open';
CREATE TABLE ops_report_lines(
 txn uuid PRIMARY KEY REFERENCES transactions(id),route text NOT NULL,currency text NOT NULL,amount bigint NOT NULL,
 cost bigint NOT NULL CHECK(cost>=0),loss bigint NOT NULL CHECK(loss>=0),reported_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ops_route_reports(
 route text NOT NULL,currency text NOT NULL,reported_at timestamptz NOT NULL,limit_minor bigint NOT NULL,
 liquidity bigint NOT NULL,rate_at timestamptz NOT NULL,maintenance boolean NOT NULL,contract_until timestamptz NOT NULL,
 PRIMARY KEY(route,currency,reported_at)
);
