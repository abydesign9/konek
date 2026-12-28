-- Existing reviewer thresholds remain mandatory.
ALTER TABLE business_books.controls ADD COLUMN rules jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(rules)='array');
ALTER TABLE business_books.batches ADD COLUMN branch text NOT NULL DEFAULT '', ADD COLUMN department text NOT NULL DEFAULT '';
ALTER TABLE business_books.pay_cycles ADD COLUMN roster jsonb;
CREATE TABLE business_books.dispatch_closures(
 company uuid,document uuid,actor uuid NOT NULL REFERENCES users,reason text NOT NULL,units jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(company,document),
 FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id));
CREATE TABLE business_books.follow_ups(
 company uuid,id uuid DEFAULT uuid_generate_v4(),document uuid NOT NULL,actor uuid NOT NULL REFERENCES users,
 day date NOT NULL,subject text NOT NULL,completed_at timestamptz,completed_by uuid REFERENCES users,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,id),FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id));
CREATE UNIQUE INDEX one_active_follow_up ON business_books.follow_ups(company,document,day) WHERE completed_at IS NULL;
CREATE TABLE business_books.notice_history(
 company uuid REFERENCES business_books.config, actor uuid REFERENCES users, event text, label text NOT NULL,category text NOT NULL,
 destination text NOT NULL,first_seen timestamptz NOT NULL DEFAULT now(),read_at timestamptz,PRIMARY KEY(company,actor,event));
DO $$ DECLARE rel text; BEGIN
 FOREACH rel IN ARRAY ARRAY['dispatch_closures','follow_ups','notice_history'] LOOP
   EXECUTE format('REVOKE ALL ON business_books.%I FROM PUBLIC',rel);
   EXECUTE format('ALTER TABLE business_books.%I ENABLE ROW LEVEL SECURITY',rel);
 END LOOP;
END $$;
CREATE TRIGGER immutable_dispatch_closure BEFORE UPDATE OR DELETE ON business_books.dispatch_closures
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
