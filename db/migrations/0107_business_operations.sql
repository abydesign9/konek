-- Additive Books controls. Keep the existing quantity, reservation and cost ledger.
ALTER TABLE business_books.items ADD COLUMN locations jsonb NOT NULL DEFAULT '{}',
 ADD COLUMN stock_version integer NOT NULL DEFAULT 0, ADD COLUMN backorders boolean NOT NULL DEFAULT false;
ALTER TABLE business_books.documents ADD COLUMN closed_at timestamptz, ADD COLUMN decision_reason text,
 ADD COLUMN cost_month date, ADD COLUMN origin_ref text, ADD COLUMN parent_expense uuid,
 ADD COLUMN expense_cycle date, ADD COLUMN next_expense date, ADD COLUMN claim_reviewer uuid REFERENCES users,
 ADD FOREIGN KEY(company,parent_expense) REFERENCES business_books.documents(company,id);
CREATE UNIQUE INDEX books_origin_ref ON business_books.documents(company,upper(btrim(origin_ref))) WHERE origin_ref IS NOT NULL AND state<>'rejected';
CREATE UNIQUE INDEX books_expense_cycle ON business_books.documents(company,parent_expense,expense_cycle) WHERE parent_expense IS NOT NULL;
CREATE TABLE business_books.stock_checks(
 company uuid, id uuid DEFAULT uuid_generate_v4(), item uuid NOT NULL, actor uuid NOT NULL REFERENCES users,
 kind text NOT NULL CHECK(kind IN ('opening','count','damage','transfer','adjustment','shortage','policy')),
 origin text NOT NULL,destination text NOT NULL,quantity integer NOT NULL,delta integer NOT NULL,
 cost bigint NOT NULL,remaining integer NOT NULL CHECK(remaining>=0),reference text NOT NULL,reason text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(company,id),UNIQUE(company,reference),
 FOREIGN KEY(company,item) REFERENCES business_books.items(company,id));
CREATE UNIQUE INDEX books_opening_once ON business_books.stock_checks(company,item) WHERE kind='opening';
CREATE TABLE business_books.return_decisions(
 company uuid, movement uuid, actor uuid NOT NULL REFERENCES users, resolution text NOT NULL CHECK(resolution IN ('credit','replacement')),
 reference text NOT NULL,amount bigint NOT NULL CHECK(amount>=0),created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,movement),UNIQUE(company,reference),FOREIGN KEY(company,movement) REFERENCES business_books.fulfilments(company,request));
CREATE TABLE business_books.projects(
 company uuid REFERENCES business_books.config,id uuid DEFAULT uuid_generate_v4(),name text NOT NULL,
 customer uuid NOT NULL,manager uuid NOT NULL REFERENCES business_employees,starts date NOT NULL,ends date NOT NULL,
 currency text NOT NULL,budget bigint NOT NULL CHECK(budget>=0),contract bigint NOT NULL CHECK(contract>0),
 notes text NOT NULL,author uuid NOT NULL REFERENCES users,closed_at timestamptz,PRIMARY KEY(company,id),
 FOREIGN KEY(company,customer) REFERENCES business_books.contacts(company,id),CHECK(ends>=starts));
CREATE UNIQUE INDEX books_project_name ON business_books.projects(company,lower(name));
CREATE TABLE business_books.budgets(
 company uuid REFERENCES business_books.config,id uuid DEFAULT uuid_generate_v4(),month date NOT NULL,category text NOT NULL,
 currency text NOT NULL,amount bigint NOT NULL CHECK(amount>0),actor uuid NOT NULL REFERENCES users,
 PRIMARY KEY(company,id),UNIQUE(company,month,category,currency));
CREATE TABLE business_books.evidence(
 company uuid REFERENCES business_books.config,id uuid DEFAULT uuid_generate_v4(),entity uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('project','expense','purchase','employee','item')),
 actor uuid NOT NULL REFERENCES users,content jsonb NOT NULL,bytes integer NOT NULL CHECK(bytes BETWEEN 1 AND 2097152),
 mime text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(company,id));
CREATE TABLE business_books.payees(
 company uuid REFERENCES business_books.config,id uuid DEFAULT uuid_generate_v4(),subject uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('supplier','employee')),label text NOT NULL,actor uuid NOT NULL REFERENCES users,
 reviewer uuid REFERENCES users,state text NOT NULL CHECK(state IN ('pending','approved','rejected','retired')),
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(company,id),CHECK(actor<>reviewer));
CREATE UNIQUE INDEX books_current_payee ON business_books.payees(company,subject,state) WHERE state IN ('pending','approved');
CREATE TABLE business_books.payment_plans(
 company uuid,id uuid DEFAULT uuid_generate_v4(),document uuid NOT NULL,payee uuid NOT NULL,amount bigint NOT NULL CHECK(amount>0),
 due date NOT NULL,author uuid NOT NULL REFERENCES users,reviewer uuid REFERENCES users,method text NOT NULL,
 state text NOT NULL CHECK(state IN ('review','approved','pending','confirmed','failed','cancelled','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(company,id),CHECK(author<>reviewer),
 FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id),
 FOREIGN KEY(company,payee) REFERENCES business_books.payees(company,id));
CREATE UNIQUE INDEX books_current_plan ON business_books.payment_plans(company,document) WHERE state IN ('review','approved','pending','confirmed');
CREATE TABLE business_books.employment(
 company uuid REFERENCES business_books.config,employee uuid REFERENCES business_employees,actor uuid NOT NULL REFERENCES users,
 profile jsonb NOT NULL,version integer NOT NULL DEFAULT 1,PRIMARY KEY(company,employee));
CREATE TABLE business_books.compensation(
 company uuid REFERENCES business_books.config,id uuid DEFAULT uuid_generate_v4(),employee uuid NOT NULL REFERENCES business_employees,
 author uuid NOT NULL REFERENCES users,effective date NOT NULL,salary bigint NOT NULL CHECK(salary>0),allowances bigint NOT NULL CHECK(allowances>=0),
 currency text NOT NULL,rate integer NOT NULL CHECK(rate BETWEEN 0 AND 10000),created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,id),UNIQUE(company,employee,effective));
CREATE TABLE business_books.pay_cycles(
 company uuid REFERENCES business_books.config,id uuid DEFAULT uuid_generate_v4(),period text NOT NULL,currency text NOT NULL,
 frequency text NOT NULL,due date NOT NULL,actor uuid NOT NULL REFERENCES users,reviewer uuid REFERENCES users,
 available bigint NOT NULL CHECK(available>=0),state text NOT NULL CHECK(state IN ('draft','review','approved','cancelled')),
 PRIMARY KEY(company,id),CHECK(actor<>reviewer),UNIQUE(company,period,currency));
ALTER TABLE business_books.documents ADD COLUMN payroll_cycle uuid,ADD FOREIGN KEY(company,payroll_cycle) REFERENCES business_books.pay_cycles(company,id);
DO $$ DECLARE rel text; BEGIN
 FOREACH rel IN ARRAY ARRAY['stock_checks','return_decisions','projects','budgets','evidence','payees','payment_plans','employment','compensation','pay_cycles'] LOOP
   EXECUTE format('REVOKE ALL ON business_books.%I FROM PUBLIC',rel);
   EXECUTE format('ALTER TABLE business_books.%I ENABLE ROW LEVEL SECURITY',rel);
 END LOOP;
 FOREACH rel IN ARRAY ARRAY['stock_checks','return_decisions','evidence','compensation'] LOOP
   EXECUTE format('CREATE TRIGGER immutable_record BEFORE UPDATE OR DELETE ON business_books.%I FOR EACH ROW EXECUTE FUNCTION public.commerce_locked()',rel);
 END LOOP;
END $$;

ALTER TABLE business_books.documents DROP CONSTRAINT books_credit_limit,
 ADD CONSTRAINT books_credit_limit CHECK(credited>=0 AND credited<=total-paid AND (kind IN ('invoice','bill') OR credited=0));
CREATE FUNCTION business_books.guard_location_balance() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.quantity-NEW.reserved < (SELECT coalesce(sum(value::bigint),0) FROM jsonb_each_text(NEW.locations)) THEN
    RAISE EXCEPTION 'Satellite stock is unavailable at the main location' USING ERRCODE='23514';
 END IF;
 NEW.stock_version := OLD.stock_version+1;
 RETURN NEW;
END $$;
CREATE TRIGGER books_locations BEFORE UPDATE OF quantity,reserved,locations,backorders ON business_books.items
 FOR EACH ROW EXECUTE FUNCTION business_books.guard_location_balance();
-- Preserve rejected bills while keeping exactly one active match and one invoice conversion.
DROP INDEX business_books.books_one_conversion;
CREATE UNIQUE INDEX books_one_conversion ON business_books.documents(company,source,kind)
 WHERE source IS NOT NULL AND (kind='invoice' OR (kind='bill' AND state<>'rejected'));
