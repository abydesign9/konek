-- This throttle is internal. The server uses the table owner just like Books.
ALTER TABLE public.request_buckets ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='anon') THEN
    REVOKE ALL ON public.request_buckets FROM anon;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='authenticated') THEN
    REVOKE ALL ON public.request_buckets FROM authenticated;
  END IF;
END $$;
