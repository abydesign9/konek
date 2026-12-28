-- Extend the existing document family. Only an issued invoice creates a receivable.
ALTER TABLE business_books.documents DROP CONSTRAINT documents_kind_check,
 ADD CONSTRAINT documents_kind_check CHECK(kind IN ('quote','invoice','purchase','bill','expense','payroll','order')),
 ADD COLUMN order_id uuid,
 ADD COLUMN supplier_reference text,
 ADD FOREIGN KEY(company,order_id) REFERENCES business_books.documents(company,id),
 ADD CHECK(order_id IS NULL OR kind IN ('purchase','expense')),
 ADD CHECK(kind<>'order' OR (state IN ('draft','confirmed','procurement','processing','ready','completed','cancelled','returned') AND paid=0));
CREATE UNIQUE INDEX books_order_per_quote ON business_books.documents(company,source) WHERE kind='order';
CREATE UNIQUE INDEX books_supplier_reference ON business_books.documents(company,contact,upper(supplier_reference))
 WHERE kind='bill' AND supplier_reference IS NOT NULL AND state<>'rejected';
CREATE INDEX books_order_links ON business_books.documents(company,order_id) WHERE order_id IS NOT NULL;

ALTER TABLE business_books.items ADD COLUMN details jsonb NOT NULL DEFAULT '{}',
 ADD COLUMN archived boolean NOT NULL DEFAULT false;
CREATE TABLE business_books.fulfilments (
 company uuid NOT NULL, document uuid NOT NULL,item uuid NOT NULL,request uuid NOT NULL,
 actor uuid NOT NULL REFERENCES public.users(id),kind text NOT NULL CHECK(kind IN ('receipt','dispatch','customer_return','supplier_return')),
 quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 1000000),
 cost bigint NOT NULL CHECK(cost>=0),reference text NOT NULL CHECK(length(reference) BETWEEN 1 AND 100),
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(company,request),
 FOREIGN KEY(company,document) REFERENCES business_books.documents(company,id),
 FOREIGN KEY(company,item) REFERENCES business_books.items(company,id),
 UNIQUE(company,document,item,kind,reference)
);
ALTER TABLE business_books.fulfilments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_books.fulfilments FROM PUBLIC;
CREATE TRIGGER immutable_fulfilment BEFORE UPDATE OR DELETE ON business_books.fulfilments
 FOR EACH ROW EXECUTE FUNCTION public.commerce_locked();
