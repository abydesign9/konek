-- Only synthetic Books can write these tables. Existing plan and access rows are unchanged.
CREATE TABLE business_books.trial_offers(
 company uuid NOT NULL REFERENCES business_books.config(company),
 revision integer NOT NULL CHECK(revision>0),
 proposed_by uuid NOT NULL REFERENCES public.admin_users(id),
 terms jsonb NOT NULL CHECK(jsonb_typeof(terms)='object'),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,revision)
);
CREATE TABLE business_books.trial_decisions(
 company uuid NOT NULL, revision integer NOT NULL,
 reviewer uuid NOT NULL REFERENCES public.admin_users(id),
 approved boolean NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(company,revision),
 FOREIGN KEY(company,revision) REFERENCES business_books.trial_offers
);
CREATE TABLE business_books.trial_periods(
 company uuid NOT NULL, version integer NOT NULL, revision integer NOT NULL,
 cadence text NOT NULL CHECK(cadence IN ('trial','monthly','annual')),
 PRIMARY KEY(company,version),
 FOREIGN KEY(company,version) REFERENCES business_books.sandbox_access,
 FOREIGN KEY(company,revision) REFERENCES business_books.trial_decisions
);
CREATE UNIQUE INDEX one_introductory_period ON business_books.trial_periods(company) WHERE cadence='trial';
CREATE TABLE business_books.trial_usage(
 company uuid NOT NULL, version integer NOT NULL, requests integer NOT NULL CHECK(requests>0),
 PRIMARY KEY(company,version),
 FOREIGN KEY(company,version) REFERENCES business_books.trial_periods
);
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['trial_offers','trial_decisions','trial_periods','trial_usage'] LOOP
   EXECUTE format('ALTER TABLE business_books.%I ENABLE ROW LEVEL SECURITY',t);
   EXECUTE format('REVOKE ALL ON business_books.%I FROM PUBLIC',t);
   IF t<>'trial_usage' THEN
    EXECUTE format('CREATE TRIGGER immutable_terms BEFORE UPDATE OR DELETE ON business_books.%I FOR EACH ROW EXECUTE FUNCTION public.commerce_locked()',t);
   END IF;
 END LOOP;
END $$;

-- Preserve independent decisions even if another writer bypasses the command service.
CREATE FUNCTION business_books.check_trial_decision() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM business_books.trial_offers o
            WHERE o.company=NEW.company AND o.revision=NEW.revision AND o.proposed_by=NEW.reviewer)
 THEN RAISE EXCEPTION 'Independent review required' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER independent_trial_review BEFORE INSERT ON business_books.trial_decisions
 FOR EACH ROW EXECUTE FUNCTION business_books.check_trial_decision();

ALTER TABLE business_books.trial_decisions ADD UNIQUE(company,revision,approved);
ALTER TABLE business_books.trial_periods
 ADD COLUMN approved boolean NOT NULL DEFAULT true CHECK(approved),
 ADD FOREIGN KEY(company,revision,approved) REFERENCES business_books.trial_decisions(company,revision,approved);
