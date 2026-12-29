-- An internal test inbox only. There are no destinations or signing secrets here.
CREATE TABLE business_books.test_subscriptions (
 company uuid NOT NULL REFERENCES business_books.config(company),
 version integer NOT NULL CHECK(version>0),
 enabled boolean NOT NULL,
 actor uuid NOT NULL REFERENCES public.users(id),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(company,version)
);
CREATE TABLE business_books.test_deliveries (
 company uuid NOT NULL,
 event uuid NOT NULL,
 subscription integer NOT NULL,
 attempt integer NOT NULL CHECK(attempt BETWEEN 1 AND 3),
 outcome text NOT NULL CHECK(outcome IN ('queued','failed','received')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(company,event,attempt),
 FOREIGN KEY(company,event) REFERENCES business_books.plan_rehearsals(company,request),
 FOREIGN KEY(company,subscription) REFERENCES business_books.test_subscriptions(company,version)
);
CREATE UNIQUE INDEX test_event_received_once ON business_books.test_deliveries(company,event) WHERE outcome='received';
CREATE INDEX test_delivery_list ON business_books.test_deliveries(company,created_at DESC);
ALTER TABLE business_books.test_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_books.test_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.test_subscriptions,business_books.test_deliveries FROM PUBLIC;
CREATE TRIGGER locked_test_subscriptions BEFORE UPDATE OR DELETE ON business_books.test_subscriptions FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
CREATE TRIGGER locked_test_deliveries BEFORE UPDATE OR DELETE ON business_books.test_deliveries FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
