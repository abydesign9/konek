CREATE TABLE public.request_buckets (
  digest text PRIMARY KEY CHECK(length(digest)=64),
  tokens numeric NOT NULL CHECK(tokens>=0),
  updated_ms bigint NOT NULL,
  expiry_ms bigint NOT NULL
);
CREATE INDEX request_buckets_expiry ON public.request_buckets(expiry_ms);
REVOKE ALL ON public.request_buckets FROM PUBLIC;
