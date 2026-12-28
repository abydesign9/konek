-- Content revisions exclude messages, assignment and finance notes.
ALTER TABLE assisted.cases ADD COLUMN content_version integer NOT NULL DEFAULT 1 CHECK(content_version>0);
CREATE TABLE assisted.consents(
 application uuid REFERENCES assisted.cases,version integer NOT NULL,case_revision integer NOT NULL,
 actor uuid NOT NULL REFERENCES users,service_version integer NOT NULL,answers jsonb NOT NULL,file_ids uuid[] NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(application,version));
CREATE TRIGGER immutable_assisted_consent BEFORE UPDATE OR DELETE ON assisted.consents FOR EACH ROW EXECUTE FUNCTION commerce_locked();
CREATE TABLE assisted.downloads(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),application uuid NOT NULL REFERENCES assisted.cases,
 document uuid NOT NULL REFERENCES assisted.files,actor uuid NOT NULL REFERENCES users,expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),used_at timestamptz);
CREATE INDEX current_document_grants ON assisted.downloads(application,actor,document) WHERE used_at IS NULL;
ALTER TABLE assisted.consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE assisted.downloads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON assisted.consents,assisted.downloads FROM PUBLIC;
