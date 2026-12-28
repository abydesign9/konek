-- Append-only review history. Test payout events cannot post into the live ledger.
CREATE TABLE business_books.awards (
 company uuid REFERENCES business_books.config, id uuid DEFAULT uuid_generate_v4(), invoice uuid NOT NULL,
 actor uuid NOT NULL REFERENCES users, rule jsonb NOT NULL, version int NOT NULL DEFAULT 1,
 approved bigint, reviewer uuid REFERENCES users, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,id), UNIQUE(company,invoice), FOREIGN KEY(company,invoice) REFERENCES business_books.documents(company,id),
 CHECK(actor<>reviewer), CHECK((approved IS NULL)=(reviewer IS NULL)));
CREATE TABLE business_books.controls (
 company uuid REFERENCES business_books.config, currency text, threshold bigint NOT NULL CHECK(threshold>0),
 actor uuid NOT NULL REFERENCES users, version int NOT NULL, reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,currency,version));
CREATE TABLE business_books.reviews (
 company uuid REFERENCES business_books.config, subject uuid, actor uuid REFERENCES users, version int, kind text NOT NULL,
 value bigint NOT NULL, role text NOT NULL, note text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,subject,version,actor));
CREATE TABLE business_books.batches (
 company uuid REFERENCES business_books.config, id uuid DEFAULT uuid_generate_v4(), currency text NOT NULL, label text NOT NULL,
 actor uuid NOT NULL REFERENCES users, state text NOT NULL DEFAULT 'review' CHECK(state IN ('review','approved','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(company,id));
CREATE TABLE business_books.transfers (
 company uuid, id uuid DEFAULT uuid_generate_v4(), batch uuid NOT NULL, payee uuid NOT NULL, reference text NOT NULL,
 category text NOT NULL, amount bigint NOT NULL CHECK(amount>0), fee bigint NOT NULL CHECK(fee>=0),
 method text NOT NULL CHECK(method IN ('card','transfer','wallet')),position int NOT NULL,
 state text NOT NULL DEFAULT 'ready' CHECK(state IN ('ready','failed','pending','confirmed')), revision int NOT NULL DEFAULT 0,
 PRIMARY KEY(company,id), UNIQUE(company,reference), UNIQUE(company,batch,position),
 FOREIGN KEY(company,batch) REFERENCES business_books.batches(company,id),
 FOREIGN KEY(company,payee) REFERENCES business_books.payees(company,id));
CREATE TABLE business_books.transfer_events (
 company uuid, transfer uuid, revision int, actor uuid NOT NULL REFERENCES users, outcome text NOT NULL,
 reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(company,transfer,revision),
 FOREIGN KEY(company,transfer) REFERENCES business_books.transfers(company,id));
CREATE UNIQUE INDEX one_test_settlement ON business_books.transfer_events(company,transfer) WHERE outcome='confirmed';
DO $$ DECLARE rel text; BEGIN
 FOREACH rel IN ARRAY ARRAY['awards','controls','reviews','batches','transfers','transfer_events'] LOOP
   EXECUTE format('REVOKE ALL ON business_books.%I FROM PUBLIC',rel);
   EXECUTE format('ALTER TABLE business_books.%I ENABLE ROW LEVEL SECURITY',rel);
 END LOOP;
 FOREACH rel IN ARRAY ARRAY['controls','reviews','transfer_events'] LOOP
   EXECUTE format('CREATE TRIGGER immutable_event BEFORE UPDATE OR DELETE ON business_books.%I FOR EACH ROW EXECUTE FUNCTION public.commerce_locked()',rel);
 END LOOP;
END $$;
