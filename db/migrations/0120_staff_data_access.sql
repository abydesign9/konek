-- Staff review data is only served through the permission-checked application.
DO $guard$
DECLARE rel text; principal text;
BEGIN
  FOREACH rel IN ARRAY ARRAY['admin_page_revisions','admin_identity_rules','admin_case_checklists',
    'admin_email_rehearsals','agent_address_requests','agent_order_rates','admin_signup_sources','card_issue_exceptions']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', rel);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',rel);
    FOR principal IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
      EXECUTE format('REVOKE ALL ON public.%I FROM %I',rel,principal);
    END LOOP;
  END LOOP;
END $guard$;
