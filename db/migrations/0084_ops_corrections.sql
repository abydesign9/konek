CREATE TABLE ops_fee_corrections(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),attempt uuid NOT NULL UNIQUE REFERENCES commerce_attempts(id),
 maker uuid NOT NULL REFERENCES admin_users(id),checker uuid REFERENCES admin_users(id),
 evidence text UNIQUE NOT NULL,reason text NOT NULL,posting uuid UNIQUE REFERENCES journals(id),
 created_at timestamptz NOT NULL DEFAULT now(),CHECK(checker<>maker)
);
