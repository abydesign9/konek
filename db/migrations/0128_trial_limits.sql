-- Optional ceilings apply only to explicit test enrolments in the isolated fixture.
CREATE FUNCTION business_books.test_plan_usage(workspace uuid, metric text, period_start timestamptz)
RETURNS bigint LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 CASE metric
 WHEN 'customers' THEN RETURN (SELECT count(*) FROM business_books.contacts WHERE company=workspace AND kind='customer' AND NOT archived);
 WHEN 'products' THEN RETURN (SELECT count(*) FROM business_books.items WHERE company=workspace AND NOT archived);
 WHEN 'branches' THEN RETURN (SELECT count(*) FROM business_books.units WHERE company=workspace AND kind='Branch' AND NOT archived);
 WHEN 'invoices' THEN RETURN (SELECT count(*) FROM business_books.documents WHERE company=workspace AND kind='invoice' AND created_at>=period_start);
 WHEN 'employees' THEN RETURN (SELECT count(*) FROM public.business_employees WHERE business_account_id=workspace AND status='active');
 WHEN 'users' THEN RETURN 1+(SELECT count(*) FROM public.business_team_members WHERE business_account_id=workspace AND status='active');
 ELSE RAISE EXCEPTION 'Unknown test usage metric';
 END CASE;
END $$;

CREATE FUNCTION business_books.test_plan_limit() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE workspace uuid; metric text:=TG_ARGV[0]; cap integer; started timestamptz;
BEGIN
 IF current_database()<>'konek_synthetic' OR current_user<>'konek_fixture' OR inet_server_addr() IS NOT NULL
    OR current_setting('listen_addresses')<>'' THEN RETURN NEW; END IF;
 IF metric IN ('users','employees') THEN
   IF NEW.status<>'active' OR (TG_OP='UPDATE' AND OLD.status='active') THEN RETURN NEW; END IF;
   workspace:=NEW.business_account_id;
 ELSE
   workspace:=NEW.company;
   IF metric='invoices' THEN
     IF NEW.kind<>'invoice' THEN RETURN NEW; END IF;
   ELSE
     IF NEW.archived OR (TG_OP='UPDATE' AND NOT OLD.archived) THEN RETURN NEW; END IF;
     IF metric='customers' AND NEW.kind<>'customer' THEN RETURN NEW; END IF;
     IF metric='branches' AND NEW.kind<>'Branch' THEN RETURN NEW; END IF;
   END IF;
 END IF;
 PERFORM 1 FROM business_books.config WHERE company=workspace FOR UPDATE;
 SELECT (o.terms->'limits'->>metric)::int,s.created_at INTO cap,started
 FROM (SELECT * FROM business_books.sandbox_access WHERE company=workspace ORDER BY version DESC LIMIT 1) s
 JOIN business_books.trial_periods p USING(company,version)
 JOIN business_books.trial_offers o USING(company,revision)
 JOIN public.business_api_keys k ON k.id=s.credential AND k.status='active' AND k.mode='sandbox'
 WHERE s.expires_at+make_interval(days=>(o.terms->>'graceDays')::int)>now();
 IF cap IS NOT NULL AND business_books.test_plan_usage(workspace,metric,started)>cap THEN
   RAISE EXCEPTION 'Test plan capacity reached' USING ERRCODE='P5001';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER test_customers AFTER INSERT OR UPDATE OF archived ON business_books.contacts FOR EACH ROW EXECUTE FUNCTION business_books.test_plan_limit('customers');
CREATE TRIGGER test_products AFTER INSERT OR UPDATE OF archived ON business_books.items FOR EACH ROW EXECUTE FUNCTION business_books.test_plan_limit('products');
CREATE TRIGGER test_branches AFTER INSERT OR UPDATE OF archived ON business_books.units FOR EACH ROW EXECUTE FUNCTION business_books.test_plan_limit('branches');
CREATE TRIGGER test_invoices AFTER INSERT ON business_books.documents FOR EACH ROW EXECUTE FUNCTION business_books.test_plan_limit('invoices');
CREATE TRIGGER test_employees AFTER INSERT OR UPDATE OF status ON public.business_employees FOR EACH ROW EXECUTE FUNCTION business_books.test_plan_limit('employees');
CREATE TRIGGER test_users AFTER INSERT OR UPDATE OF status ON public.business_team_members FOR EACH ROW EXECUTE FUNCTION business_books.test_plan_limit('users');
