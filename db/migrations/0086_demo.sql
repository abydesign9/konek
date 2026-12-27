-- No provider, settlement, balance, reporting or audit tables are shared with examples.
CREATE SCHEMA IF NOT EXISTS raviion_demo;
REVOKE ALL ON SCHEMA raviion_demo FROM PUBLIC;
CREATE TABLE IF NOT EXISTS raviion_demo.sessions (
  owner_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  area text NOT NULL CHECK (area IN ('personal','business','agent')),
  revision integer NOT NULL DEFAULT 0,
  snapshot jsonb NOT NULL,
  PRIMARY KEY(owner_id,area)
);
CREATE TABLE IF NOT EXISTS raviion_demo.activity (
  owner_id uuid NOT NULL,
  area text NOT NULL,
  revision integer NOT NULL,
  request_id uuid NOT NULL,
  command jsonb NOT NULL,
  receipt jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(owner_id,area,revision),
  UNIQUE(owner_id,area,request_id),
  FOREIGN KEY(owner_id,area) REFERENCES raviion_demo.sessions(owner_id,area) ON DELETE CASCADE
);
REVOKE ALL ON ALL TABLES IN SCHEMA raviion_demo FROM PUBLIC;
ALTER TABLE raviion_demo.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE raviion_demo.activity ENABLE ROW LEVEL SECURITY;
