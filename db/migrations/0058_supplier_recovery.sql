-- Historical rows have no dispatch identity. Never invent evidence for them.
ALTER TABLE purchase_attempts
  ADD COLUMN instruction_ref text,
  ADD COLUMN supplier_product_id uuid,
  ADD COLUMN supplier_sku text,
  ADD COLUMN vendor_ref text,
  ADD COLUMN checked_at timestamptz,
  ADD COLUMN escalated_at timestamptz;
CREATE UNIQUE INDEX supplier_instruction ON purchase_attempts(instruction_ref);
CREATE UNIQUE INDEX supplier_receipt ON purchase_attempts(supplier_id,vendor_ref) WHERE vendor_ref IS NOT NULL;
CREATE UNIQUE INDEX one_active_supplier ON purchase_attempts(txn_id)
  WHERE instruction_ref IS NOT NULL AND status <> 'failed';
CREATE INDEX supplier_due ON purchase_attempts(checked_at)
  WHERE instruction_ref IS NOT NULL AND status IN ('submitted','pending','unknown');
