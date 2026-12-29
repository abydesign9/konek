-- Test invoices are deliberately separate from production accounting.
CREATE TABLE business_books.plan_rehearsals (
 company uuid NOT NULL,
 request uuid NOT NULL,
 revision integer NOT NULL,
 cadence text NOT NULL CHECK (cadence IN ('monthly','annual')),
 amount bigint NOT NULL CHECK (amount BETWEEN 0 AND 9000000000000),
 method text NOT NULL CHECK (method IN ('card','wallet')),
 outcome text NOT NULL CHECK (outcome IN ('confirmed','failed')),
 period_version integer,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,request),
 UNIQUE(company,period_version),
 CHECK ((outcome='confirmed') = (period_version IS NOT NULL)),
 FOREIGN KEY(company,request) REFERENCES business_books.actions(company,request) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(company,revision) REFERENCES business_books.trial_decisions(company,revision),
 FOREIGN KEY(company,period_version) REFERENCES business_books.trial_periods(company,version) DEFERRABLE INITIALLY DEFERRED
);
ALTER TABLE business_books.plan_rehearsals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.plan_rehearsals FROM PUBLIC;
CREATE TRIGGER immutable_plan_rehearsals BEFORE UPDATE OR DELETE ON business_books.plan_rehearsals
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
CREATE INDEX plan_rehearsal_timeline ON business_books.plan_rehearsals(company,created_at DESC);
