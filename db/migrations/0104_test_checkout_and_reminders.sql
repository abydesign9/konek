-- Existing test events retain their wallet behaviour and their original IDs.
ALTER TABLE raviion_demo.invoice_events
 ADD COLUMN adapter text NOT NULL DEFAULT 'wallet' CHECK(adapter IN ('wallet','card','transfer')),
 ADD COLUMN outcome text NOT NULL DEFAULT 'confirmed' CHECK(outcome IN ('pending','confirmed','failed')),
 ADD COLUMN resolves uuid,
 ADD CONSTRAINT demo_transfer_one_result UNIQUE(company,document,tester,resolves),
 ADD FOREIGN KEY(company,document,tester,resolves) REFERENCES raviion_demo.invoice_events(company,document,tester,reference),
 ADD CHECK(resolves IS NULL OR (adapter='transfer' AND outcome<>'pending' AND reverses IS NULL AND resolves<>reference)),
 ADD CHECK(reverses IS NULL OR outcome='confirmed'),
 ADD CHECK(outcome<>'pending' OR adapter='transfer');
ALTER TABLE business_books.documents ADD COLUMN reminder_consent_at timestamptz;
ALTER TABLE business_books.reminder_events ADD COLUMN late_days smallint NOT NULL DEFAULT 0 CHECK(late_days BETWEEN 0 AND 3);
