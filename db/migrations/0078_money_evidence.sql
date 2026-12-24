-- No old instructions are automatically enrolled in the simulator.
ALTER TABLE money_lab_outcomes ADD COLUMN instruction uuid UNIQUE DEFAULT uuid_generate_v4(),
 ADD COLUMN terms jsonb, ADD COLUMN recorded_at timestamptz NOT NULL DEFAULT now();
CREATE TABLE money_close_batches(
 provider text NOT NULL, starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
 provider_lines jsonb NOT NULL CHECK(jsonb_typeof(provider_lines)='array'),
 bank_lines jsonb NOT NULL CHECK(jsonb_typeof(bank_lines)='array'),
 checked_at timestamptz, matched boolean, closed boolean,
 PRIMARY KEY(provider,starts_at),CHECK(ends_at>starts_at)
);
CREATE INDEX money_live_beneficiary ON money_beneficiaries(owner_id,destination,ending)
 WHERE saved AND NOT retired;
CREATE FUNCTION money_no_rewrite() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 RAISE EXCEPTION 'Money event history is append-only';
END $$;
CREATE TRIGGER money_event_history BEFORE UPDATE OR DELETE ON money_events
 FOR EACH ROW EXECUTE FUNCTION money_no_rewrite();
