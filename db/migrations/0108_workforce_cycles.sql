-- Preserve employment revisions and the exact approved inputs of offline pay runs.
ALTER TABLE business_books.employment ADD COLUMN state text NOT NULL DEFAULT 'active'
 CHECK(state IN ('active','suspended','offboarded'));
CREATE TABLE business_books.employment_history (
 company uuid NOT NULL, employee uuid NOT NULL, version integer NOT NULL, state text NOT NULL,
 actor uuid NOT NULL REFERENCES users, profile jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,employee,version), FOREIGN KEY(company,employee) REFERENCES business_books.employment(company,employee));
ALTER TABLE business_books.employment_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.employment_history FROM PUBLIC;
CREATE TRIGGER immutable_profile BEFORE UPDATE OR DELETE ON business_books.employment_history
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
ALTER TABLE business_books.pay_cycles ADD COLUMN starts date NOT NULL, ADD COLUMN ends date NOT NULL,
 ADD COLUMN reason text, ADD CHECK(ends>=starts AND due>=ends);
ALTER TABLE business_books.pay_cycles DROP CONSTRAINT pay_cycles_company_period_currency_key;
CREATE UNIQUE INDEX active_pay_period ON business_books.pay_cycles(company,period,currency) WHERE state<>'cancelled';
CREATE TABLE business_books.pay_attempts (
 company uuid, id uuid DEFAULT uuid_generate_v4(), document uuid NOT NULL,plan uuid NOT NULL, actor uuid NOT NULL REFERENCES users,
 outcome text NOT NULL CHECK(outcome IN ('confirmed','failed','pending')),created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,id),FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id),
 FOREIGN KEY(company,plan) REFERENCES business_books.payment_plans(company,id));
ALTER TABLE business_books.pay_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.pay_attempts FROM PUBLIC;
CREATE UNIQUE INDEX one_confirmed_payroll_row ON business_books.pay_attempts(company,document) WHERE outcome='confirmed';
CREATE TRIGGER immutable_attempt BEFORE UPDATE OR DELETE ON business_books.pay_attempts
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
