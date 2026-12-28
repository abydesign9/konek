-- Reporting, exception evidence and user-specific in-app preferences only.
CREATE TABLE business_books.units(
 company uuid REFERENCES business_books.config,id uuid DEFAULT uuid_generate_v4(), kind text NOT NULL
 CHECK(kind IN ('Branch','Department','Cost centre','Warehouse')),name text NOT NULL,manager uuid REFERENCES business_employees,
 version int NOT NULL DEFAULT 1,archived boolean NOT NULL DEFAULT false,actor uuid NOT NULL REFERENCES users,
 PRIMARY KEY(company,id));
CREATE UNIQUE INDEX unit_names ON business_books.units(company,kind,lower(name));
CREATE TABLE business_books.inbox(
 company uuid REFERENCES business_books.config,actor uuid REFERENCES users,muted text[] NOT NULL DEFAULT '{}',
 seen text[] NOT NULL DEFAULT '{}',revision int NOT NULL DEFAULT 1,PRIMARY KEY(company,actor));
CREATE TABLE business_books.statement_lines(
 company uuid REFERENCES business_books.config,id uuid DEFAULT uuid_generate_v4(),actor uuid NOT NULL REFERENCES users,
 reference text NOT NULL,currency text NOT NULL,amount bigint NOT NULL CHECK(amount>0),day date NOT NULL,
 direction text NOT NULL CHECK(direction IN ('In','Out')),created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,id),UNIQUE(company,currency,reference,day,amount,direction));
CREATE TABLE business_books.exceptions(
 company uuid, line uuid,version int,reviewer uuid NOT NULL REFERENCES users,reason text NOT NULL,
 status text NOT NULL CHECK(status IN ('Requires investigation','Resolved')),
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(company,line,version),
 FOREIGN KEY(company,line) REFERENCES business_books.statement_lines(company,id));
DO $$ DECLARE rel text; BEGIN
 FOREACH rel IN ARRAY ARRAY['units','inbox','statement_lines','exceptions'] LOOP
   EXECUTE format('REVOKE ALL ON business_books.%I FROM PUBLIC',rel);
   EXECUTE format('ALTER TABLE business_books.%I ENABLE ROW LEVEL SECURITY',rel);
 END LOOP;
 FOREACH rel IN ARRAY ARRAY['statement_lines','exceptions'] LOOP
   EXECUTE format('CREATE TRIGGER immutable_event BEFORE UPDATE OR DELETE ON business_books.%I FOR EACH ROW EXECUTE FUNCTION public.commerce_locked()',rel);
 END LOOP;
END $$;
