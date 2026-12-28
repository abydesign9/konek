-- Null deductions mean evidence is missing. Preserve all historical report lines.
ALTER TABLE ops_report_lines ADD COLUMN tax_minor bigint CHECK(tax_minor>=0),
 ADD COLUMN pass_minor bigint CHECK(pass_minor>=0), ADD COLUMN refund_minor bigint CHECK(refund_minor>=0 AND refund_minor<=amount),
 ADD COLUMN rate_version text;
CREATE TABLE ops_bank_lines(
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),file_ref text NOT NULL CHECK(file_ref=upper(btrim(file_ref))),row_no integer NOT NULL CHECK(row_no>0),
 txn uuid NOT NULL REFERENCES transactions,amount bigint NOT NULL CHECK(amount>0),currency text NOT NULL,
 recorded_by uuid NOT NULL REFERENCES admin_users,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(file_ref,row_no));
CREATE TABLE ops_bank_matches(
 line uuid PRIMARY KEY REFERENCES ops_bank_lines,case_id uuid NOT NULL UNIQUE REFERENCES ops_cases,
 txn uuid NOT NULL UNIQUE REFERENCES transactions,matched_by uuid NOT NULL REFERENCES admin_users,
 reason text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
REVOKE ALL ON ops_bank_lines,ops_bank_matches FROM PUBLIC;
ALTER TABLE ops_bank_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE ops_bank_matches ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER ops_bank_line_locked BEFORE UPDATE OR DELETE ON ops_bank_lines FOR EACH ROW EXECUTE FUNCTION commerce_locked();
CREATE TRIGGER ops_bank_match_locked BEFORE UPDATE OR DELETE ON ops_bank_matches FOR EACH ROW EXECUTE FUNCTION commerce_locked();
