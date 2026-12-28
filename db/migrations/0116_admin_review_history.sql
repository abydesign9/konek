-- Snapshot only material present at migration time. Do not reconstruct earlier versions.
CREATE FUNCTION protect_admin_review_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 RAISE EXCEPTION 'Admin review history is append only';
END $$;

ALTER TABLE content_pages ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision>0);
CREATE TABLE admin_page_revisions (
 slug text NOT NULL REFERENCES content_pages(slug),
 revision integer NOT NULL CHECK(revision>0),
 title text NOT NULL, subtitle text, sections jsonb NOT NULL,
 published boolean NOT NULL, updated_by uuid, updated_at timestamptz NOT NULL,
 PRIMARY KEY (slug,revision)
);
INSERT INTO admin_page_revisions
 SELECT slug,revision,title,subtitle,sections,published,updated_by,updated_at FROM content_pages;
CREATE TRIGGER immutable_page_revisions BEFORE UPDATE OR DELETE ON admin_page_revisions
 FOR EACH ROW EXECUTE FUNCTION protect_admin_review_history();
CREATE FUNCTION next_admin_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN NEW.revision:=1; ELSE NEW.revision:=OLD.revision+1; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER page_version BEFORE INSERT OR UPDATE ON content_pages
 FOR EACH ROW EXECUTE FUNCTION next_admin_revision();
CREATE FUNCTION record_page_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO admin_page_revisions VALUES
 (NEW.slug,NEW.revision,NEW.title,NEW.subtitle,NEW.sections,NEW.published,NEW.updated_by,NEW.updated_at);
 RETURN NEW;
END $$;
CREATE TRIGGER keep_page_history AFTER INSERT OR UPDATE ON content_pages
 FOR EACH ROW EXECUTE FUNCTION record_page_revision();

ALTER TABLE kyc_requirements ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK(revision>0);
CREATE TABLE admin_identity_rules (
 requirement uuid NOT NULL REFERENCES kyc_requirements(id),
 revision integer NOT NULL, country_code text, tier smallint NOT NULL,
 method_groups jsonb NOT NULL, label text, active boolean NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(requirement,revision)
);
INSERT INTO admin_identity_rules(requirement,revision,country_code,tier,method_groups,label,active)
 SELECT id,revision,country_code,tier,method_groups,label,active FROM kyc_requirements;
CREATE TRIGGER immutable_identity_rules BEFORE UPDATE OR DELETE ON admin_identity_rules
 FOR EACH ROW EXECUTE FUNCTION protect_admin_review_history();
CREATE TRIGGER kyc_version BEFORE INSERT OR UPDATE ON kyc_requirements
 FOR EACH ROW EXECUTE FUNCTION next_admin_revision();
CREATE FUNCTION record_identity_rule() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO admin_identity_rules(requirement,revision,country_code,tier,method_groups,label,active)
 VALUES(NEW.id,NEW.revision,NEW.country_code,NEW.tier,NEW.method_groups,NEW.label,NEW.active);
 RETURN NEW;
END $$;
CREATE TRIGGER keep_identity_rules AFTER INSERT OR UPDATE ON kyc_requirements
 FOR EACH ROW EXECUTE FUNCTION record_identity_rule();

-- Identity cases do not specify a single target tier. Retain the applicable
-- country rule for each tier, falling back to the global rule for that tier.
CREATE TABLE admin_case_checklists (
 case_id uuid REFERENCES identity_cases(id), tier smallint NOT NULL,
 requirement uuid NOT NULL, revision integer NOT NULL,
 PRIMARY KEY(case_id,tier), FOREIGN KEY(requirement,revision) REFERENCES admin_identity_rules
);
CREATE INDEX case_checklist_versions ON admin_case_checklists(requirement,revision);
CREATE TRIGGER immutable_case_checklists BEFORE UPDATE OR DELETE ON admin_case_checklists
 FOR EACH ROW EXECUTE FUNCTION protect_admin_review_history();
CREATE FUNCTION record_case_checklist() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO admin_case_checklists(case_id,tier,requirement,revision)
 SELECT DISTINCT ON (r.tier) NEW.id,r.tier,r.id,r.revision
 FROM kyc_requirements r JOIN users u ON u.id=NEW.user_id
 WHERE r.active AND (r.country_code=u.country_code OR r.country_code IS NULL)
 ORDER BY r.tier,r.country_code NULLS LAST;
 RETURN NEW;
END $$;
CREATE TRIGGER keep_case_checklist AFTER INSERT ON identity_cases
 FOR EACH ROW EXECUTE FUNCTION record_case_checklist();
