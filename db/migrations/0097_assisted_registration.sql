ALTER TABLE business_accounts ADD COLUMN management_only boolean NOT NULL DEFAULT false,
 ADD CONSTRAINT management_requires_provider_review CHECK (NOT management_only OR kyb_status<>'verified');
CREATE SCHEMA assisted;
REVOKE ALL ON SCHEMA assisted FROM PUBLIC;
CREATE TABLE assisted.services(
 code text NOT NULL, version integer NOT NULL CHECK(version>0), config jsonb NOT NULL,
 enabled boolean NOT NULL DEFAULT false, effective date NOT NULL DEFAULT CURRENT_DATE,
 author uuid REFERENCES public.admin_users(id), created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(code,version)
);
INSERT INTO assisted.services(code,version,config) VALUES
 ('BN',1,'{"name":"Business Name","category":"BN"}'),
 ('LTD',1,'{"name":"Private Limited Company (LTD)","category":"LTD"}');
CREATE TABLE assisted.cases(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 company uuid NOT NULL REFERENCES public.business_accounts(id), owner_id uuid NOT NULL REFERENCES public.users(id),
 code text NOT NULL, version integer NOT NULL, FOREIGN KEY(code,version) REFERENCES assisted.services(code,version),
 stage text NOT NULL DEFAULT 'Draft', payment text NOT NULL DEFAULT 'Unpaid',
 price jsonb NOT NULL, answers jsonb NOT NULL, submitted jsonb, registration jsonb,
 officer uuid REFERENCES public.admin_users(id), revision integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz,
 customer_read timestamptz, staff_read timestamptz
);
CREATE UNIQUE INDEX one_current_registration ON assisted.cases(company) WHERE stage NOT IN ('Cancelled','Rejected','Refunded','Completed');
CREATE TABLE assisted.files(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), application uuid NOT NULL REFERENCES assisted.cases(id),
 slot text NOT NULL, version integer NOT NULL, category text NOT NULL CHECK(category IN ('customer','official','evidence','message')),
 storage_key text NOT NULL UNIQUE, mime text NOT NULL, size_bytes integer NOT NULL,
 status text NOT NULL DEFAULT 'Pending', author uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(application,category,slot,version)
);
CREATE TABLE assisted.tickets(
 number bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, application uuid NOT NULL REFERENCES assisted.cases(id),
 category text NOT NULL, priority text NOT NULL, status text NOT NULL DEFAULT 'Open', body jsonb NOT NULL,
 officer uuid REFERENCES public.admin_users(id), resolution jsonb, resolved_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE assisted.events(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, application uuid NOT NULL REFERENCES assisted.cases(id),
 actor uuid NOT NULL, staff boolean NOT NULL, internal boolean NOT NULL, kind text NOT NULL,
 stage text NOT NULL, body jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX registration_timeline ON assisted.events(application,id);
CREATE TABLE assisted.payments(
 application uuid NOT NULL REFERENCES assisted.cases(id), reference text UNIQUE NOT NULL,
 kind text NOT NULL CHECK(kind IN ('Pending','Failed','Confirmed','Refunded')),
 amount bigint NOT NULL CHECK(amount>=0), actor uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(application,reference)
);
CREATE UNIQUE INDEX registration_single_confirmation ON assisted.payments(application,kind) WHERE kind IN ('Confirmed','Refunded');
CREATE TABLE assisted.upgrades(
 company uuid PRIMARY KEY REFERENCES public.business_accounts(id), application uuid UNIQUE NOT NULL REFERENCES assisted.cases(id),
 registration_number text UNIQUE NOT NULL, registered_name text NOT NULL, registered_on date NOT NULL,
 authorised_at timestamptz, verification text NOT NULL DEFAULT 'Awaiting authorisation'
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['services','cases','files','tickets','events','payments','upgrades'] LOOP
 EXECUTE format('ALTER TABLE assisted.%I ENABLE ROW LEVEL SECURITY',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['services','events','payments'] LOOP
 EXECUTE format('CREATE TRIGGER immutable_entry BEFORE UPDATE OR DELETE ON assisted.%I FOR EACH ROW EXECUTE FUNCTION public.commerce_locked()',t);
 END LOOP;
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA assisted FROM PUBLIC;
INSERT INTO admin_roles(name,description) VALUES ('cac_manager','Registration manager'),('cac_officer','Registration officer'),
 ('cac_verify','Registration document reviewer'),('cac_support','Registration customer support'),('cac_finance','Registration finance'),('cac_auditor','Registration auditor') ON CONFLICT DO NOTHING;
INSERT INTO admin_permissions(key,type_key,label) SELECT 'cac.'||scope,'finance','Assisted registration · '||scope
 FROM unnest(ARRAY['manage','process','verify','support','finance','audit']) scope;
INSERT INTO admin_role_permissions(role_name,permission_key)
 SELECT 'super_admin',key FROM admin_permissions WHERE key LIKE 'cac.%';
INSERT INTO admin_role_permissions(role_name,permission_key) VALUES
 ('cac_manager','cac.manage'),('cac_manager','cac.process'),('cac_manager','cac.support'),
 ('cac_officer','cac.process'),('cac_verify','cac.verify'),('cac_support','cac.support'),
 ('cac_finance','cac.finance'),('cac_auditor','cac.audit');
-- Private evidence for an existing registered-company application is not a paid service.
INSERT INTO assisted.services(code,version,config) VALUES ('VERIFICATION',1,'{"name":"Business verification documents","category":"Verification"}');
