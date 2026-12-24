CREATE TABLE service_controls (
  service text PRIMARY KEY,
  mode text NOT NULL DEFAULT 'off' CHECK(mode IN ('off','internal','invited','public','maintenance','emergency')),
  version integer NOT NULL DEFAULT 1,
  changed_at timestamptz NOT NULL DEFAULT now(),
  changed_by uuid REFERENCES admin_users(id)
);
INSERT INTO service_controls(service) VALUES ('esim_marketplace');
-- A specific synthetic product, user and supplier must be approved together.
CREATE TABLE marketplace_eligibility (
  user_id uuid NOT NULL REFERENCES users(id),
  product_id uuid NOT NULL REFERENCES catalog_products(id),
  supplier_id text NOT NULL REFERENCES vendors(id),
  cohort text NOT NULL CHECK(cohort IN ('internal','invited','public')),
  max_ngn_minor bigint NOT NULL CHECK(max_ngn_minor>0),
  valid_until timestamptz NOT NULL,
  PRIMARY KEY(user_id,product_id,supplier_id)
);
INSERT INTO admin_permissions(key,type_key,label) VALUES ('release.pause','system','Inspect and suspend new marketplace orders');
INSERT INTO admin_role_permissions(role_name,permission_key) VALUES ('super_admin','release.pause'),('risk','release.pause');
