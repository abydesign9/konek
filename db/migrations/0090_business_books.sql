-- Operational books only. No payment credentials or journal write privileges.
CREATE SCHEMA business_books;
REVOKE ALL ON SCHEMA business_books FROM PUBLIC;
CREATE TABLE business_books.config(
 company uuid PRIMARY KEY REFERENCES public.business_accounts(id),
 preferences jsonb NOT NULL DEFAULT '{}', serial_no integer NOT NULL DEFAULT 0,
 plan text NOT NULL DEFAULT 'standard' CHECK(plan IN ('standard','read_only'))
);
CREATE TABLE business_books.contacts(
 company uuid REFERENCES business_books.config, id uuid DEFAULT uuid_generate_v4(),
 kind text NOT NULL CHECK(kind IN ('customer','supplier')), name text NOT NULL,
 details jsonb NOT NULL, archived boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(company,id)
);
CREATE UNIQUE INDEX unique_book_names ON business_books.contacts(company,kind,lower(name)) WHERE NOT archived;
CREATE TABLE business_books.items(
 company uuid REFERENCES business_books.config, id uuid DEFAULT uuid_generate_v4(),
 name text NOT NULL, sku text NOT NULL, unit text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('stock','service','order')), currency text NOT NULL,
 price bigint NOT NULL CHECK(price>=0), minimum integer NOT NULL DEFAULT 0 CHECK(minimum>=0),
 quantity integer NOT NULL DEFAULT 0, reserved integer NOT NULL DEFAULT 0,
 valuation bigint NOT NULL DEFAULT 0 CHECK(valuation>=0),
 CHECK(quantity>=reserved AND reserved>=0), PRIMARY KEY(company,id), UNIQUE(company,sku)
);
CREATE TABLE business_books.documents(
 company uuid REFERENCES business_books.config, id uuid DEFAULT uuid_generate_v4(),
 number text NOT NULL, kind text NOT NULL CHECK(kind IN ('quote','invoice','purchase','bill','expense','payroll')),
 contact uuid, source uuid, project text NOT NULL DEFAULT '', branch text NOT NULL DEFAULT '',
 currency text NOT NULL CHECK(currency IN ('NGN','USD','GBP','EUR')),
 total bigint NOT NULL CHECK(total BETWEEN 1 AND 9000000000000),
 paid bigint NOT NULL DEFAULT 0 CHECK(paid>=0 AND paid<=total),
 state text NOT NULL, delivery text NOT NULL DEFAULT 'open', disputed boolean NOT NULL DEFAULT false,
 due date NOT NULL, issued date NOT NULL DEFAULT CURRENT_DATE,
 body jsonb NOT NULL, author uuid NOT NULL REFERENCES public.users(id), reviewer uuid REFERENCES public.users(id),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(company,id), UNIQUE(company,number),
 FOREIGN KEY(company,contact) REFERENCES business_books.contacts(company,id),
 FOREIGN KEY(company,source) REFERENCES business_books.documents(company,id)
);
CREATE INDEX books_docs_date ON business_books.documents(company,kind,created_at DESC);
CREATE INDEX books_contact ON business_books.documents(company,contact);
CREATE UNIQUE INDEX books_one_conversion ON business_books.documents(company,source,kind)
 WHERE source IS NOT NULL AND kind IN ('invoice','bill');
CREATE TABLE business_books.payments(
 company uuid, id uuid DEFAULT uuid_generate_v4(), document uuid NOT NULL,
 reference text NOT NULL, amount bigint NOT NULL CHECK(amount>0),
 receipt_no bigint GENERATED ALWAYS AS IDENTITY UNIQUE, balance_after bigint NOT NULL CHECK(balance_after>=0),
 issuer_role text NOT NULL CHECK(issuer_role IN ('owner','finance')),
 method text NOT NULL, recorded_by uuid NOT NULL REFERENCES public.users(id),
 reversed_by uuid REFERENCES public.users(id), reversed_at timestamptz, reason text,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(company,id),
 UNIQUE(company,reference), FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id)
);
CREATE INDEX books_allocations ON business_books.payments(company,document);
CREATE TABLE business_books.movements(
 company uuid, id uuid DEFAULT uuid_generate_v4(), document uuid NOT NULL, item uuid NOT NULL,
 quantity integer NOT NULL, cost bigint NOT NULL, kind text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(company,id),
 FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id),
 FOREIGN KEY(company,item) REFERENCES business_books.items(company,id)
);
CREATE TABLE business_books.actions(
 company uuid REFERENCES business_books.config, request uuid, actor uuid NOT NULL REFERENCES public.users(id),
 operation text NOT NULL, fingerprint text NOT NULL, result uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(company,request)
);
CREATE INDEX books_history ON business_books.actions(company,created_at DESC);
CREATE TRIGGER immutable_operations BEFORE UPDATE OR DELETE ON business_books.actions FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
CREATE TRIGGER immutable_stock BEFORE UPDATE OR DELETE ON business_books.movements FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
REVOKE ALL ON ALL TABLES IN SCHEMA business_books FROM PUBLIC;
ALTER TABLE business_books.config ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_books.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_books.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_books.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_books.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_books.movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_books.actions ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX one_stock_event ON business_books.movements(company,document,item,kind) WHERE kind IN ('receive','deliver');
CREATE UNIQUE INDEX employee_period ON business_books.documents(company,(body->>'employee'),(body->>'period')) WHERE kind='payroll' AND state<>'rejected';
CREATE UNIQUE INDEX expense_source ON business_books.documents(company,upper(body->>'reference')) WHERE kind='expense' AND state<>'rejected';
ALTER TABLE business_books.documents
 ADD COLUMN repeat_state text CHECK(repeat_state IN ('active','paused','cancelled')),
 ADD COLUMN next_issue date,
 ADD COLUMN series uuid,
 ADD COLUMN cycle date,
 ADD FOREIGN KEY(company,series) REFERENCES business_books.documents(company,id),
 ADD UNIQUE(company,series,cycle);
INSERT INTO admin_permissions(key,type_key,label) VALUES ('books.manage','finance','Pause new business records or restore access');
INSERT INTO admin_role_permissions(role_name,permission_key) VALUES ('super_admin','books.manage');
ALTER TABLE business_books.config ADD COLUMN paused_by uuid REFERENCES admin_users(id);
ALTER TABLE business_books.documents
 ADD COLUMN link_digest text UNIQUE,
 ADD COLUMN viewed_at timestamptz,
 ADD COLUMN answered_at timestamptz;
