-- Private payloads commit with the corresponding case revision. Preserve legacy keys.
ALTER TABLE assisted.files ADD COLUMN payload jsonb,
  ADD COLUMN ticket bigint,
  ADD CONSTRAINT assisted_payload_shape CHECK (payload IS NULL OR
    (jsonb_typeof(payload)='object' AND payload ?& ARRAY['ct','dek','tag','iv'] AND size_bytes BETWEEN 1 AND 2097152));
ALTER TABLE assisted.tickets ADD CONSTRAINT assisted_ticket_scope UNIQUE (application,number);
ALTER TABLE assisted.files ADD FOREIGN KEY (application,ticket) REFERENCES assisted.tickets(application,number),
  ADD CHECK (ticket IS NULL OR category='message');
CREATE TABLE assisted.staff_reads(
 application uuid NOT NULL REFERENCES assisted.cases(id),
 officer uuid NOT NULL REFERENCES admin_users(id),
 last_event bigint NOT NULL CHECK(last_event>=0),
 PRIMARY KEY(application,officer)
);
CREATE TABLE assisted.feedback(
 application uuid NOT NULL, ticket bigint NOT NULL,
 submitted_at timestamptz NOT NULL DEFAULT now(), actor uuid NOT NULL REFERENCES users(id),
 rating smallint NOT NULL CHECK(rating BETWEEN 1 AND 5), comment jsonb NOT NULL,
 PRIMARY KEY(application,ticket), FOREIGN KEY(application,ticket) REFERENCES assisted.tickets(application,number)
);
CREATE TABLE assisted.test_decisions(
 application uuid NOT NULL REFERENCES assisted.cases(id), revision integer NOT NULL,
 actor uuid NOT NULL REFERENCES admin_users(id), result text NOT NULL CHECK(result IN ('Pending','Approved','Rejected')),
 payee text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(application,revision)
);
CREATE TABLE assisted.test_access(
 user_id uuid PRIMARY KEY REFERENCES users(id), expires_at timestamptz NOT NULL
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['staff_reads','feedback','test_decisions','test_access'] LOOP
 EXECUTE format('ALTER TABLE assisted.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('REVOKE ALL ON assisted.%I FROM PUBLIC',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['feedback','test_decisions'] LOOP
 EXECUTE format('CREATE TRIGGER immutable_entry BEFORE UPDATE OR DELETE ON assisted.%I FOR EACH ROW EXECUTE FUNCTION public.commerce_locked()',t);
 END LOOP;
END $$;

-- Simulations never post to payments, invoices, wallets, sales or the general ledger.
CREATE TABLE raviion_demo.invoice_events (
 company uuid NOT NULL, document uuid NOT NULL, tester uuid NOT NULL REFERENCES users(id),
 reference uuid NOT NULL, sequence_no bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 amount bigint NOT NULL CHECK(amount>0), reverses uuid, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (company,document,tester,reference), UNIQUE(company,document,tester,reverses),
 FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id),
 FOREIGN KEY(company,document,tester,reverses) REFERENCES raviion_demo.invoice_events(company,document,tester,reference)
);
ALTER TABLE raviion_demo.invoice_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON raviion_demo.invoice_events FROM PUBLIC;
CREATE TRIGGER immutable_entry BEFORE UPDATE OR DELETE ON raviion_demo.invoice_events
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
