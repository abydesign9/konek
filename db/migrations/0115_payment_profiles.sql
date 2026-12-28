-- These profiles can narrow existing payment permissions only.
CREATE TABLE business_books.payment_profiles(
 company uuid REFERENCES business_books.config, id uuid DEFAULT uuid_generate_v4(),name text NOT NULL,permissions text[] NOT NULL,
 actor uuid NOT NULL REFERENCES users,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(company,id));
CREATE UNIQUE INDEX unique_profile_name ON business_books.payment_profiles(company,lower(name));
CREATE TABLE business_books.payment_assignments(
 company uuid NOT NULL,member uuid REFERENCES users,version integer CHECK(version>0),profile uuid,
 actor uuid NOT NULL REFERENCES users,reason text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(company,profile) REFERENCES business_books.payment_profiles(company,id),
 FOREIGN KEY(company) REFERENCES business_books.config,PRIMARY KEY(company,member,version));
CREATE VIEW business_books.current_assignments AS
 SELECT DISTINCT ON(a.company,a.member) a.company,a.member,a.version,a.profile,p.permissions
 FROM business_books.payment_assignments a LEFT JOIN business_books.payment_profiles p ON (a.company,a.profile)=(p.company,p.id)
 ORDER BY a.company,a.member,a.version DESC;
REVOKE ALL ON business_books.payment_profiles,business_books.payment_assignments,business_books.current_assignments FROM PUBLIC;
ALTER TABLE business_books.payment_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_books.payment_assignments ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER immutable_payment_profile BEFORE UPDATE OR DELETE ON business_books.payment_profiles FOR EACH ROW EXECUTE FUNCTION commerce_locked();
CREATE TRIGGER immutable_payment_assignment BEFORE UPDATE OR DELETE ON business_books.payment_assignments FOR EACH ROW EXECUTE FUNCTION commerce_locked();

-- Keep the original decisions when a member is reauthorised. A fresh signature
-- belongs to the new profile revision and never replaces an earlier review.
ALTER TABLE business_books.reviews ADD COLUMN profile_version integer NOT NULL DEFAULT 0;
ALTER TABLE business_books.reviews DROP CONSTRAINT reviews_pkey,
 ADD PRIMARY KEY(company,subject,version,actor,profile_version);
