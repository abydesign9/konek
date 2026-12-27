-- Keep the existing unique (company, series, cycle) generation guard.
-- A legacy monthly series will anchor to its currently scheduled date.
ALTER TABLE business_books.documents
  ADD COLUMN repeat_frequency text CHECK (repeat_frequency IN ('weekly','monthly','quarterly','yearly','custom')),
  ADD COLUMN repeat_days integer CHECK (repeat_days BETWEEN 1 AND 365),
  ADD COLUMN repeat_start date,
  ADD COLUMN repeat_end date,
  ADD COLUMN completed_at timestamptz,
  ADD CONSTRAINT books_schedule_dates CHECK (repeat_end IS NULL OR
    (repeat_start IS NOT NULL AND repeat_end >= repeat_start)),
  ADD CONSTRAINT books_schedule_days CHECK ((repeat_frequency IS NOT DISTINCT FROM 'custom') = (repeat_days IS NOT NULL)),
  ADD CONSTRAINT books_schedule_complete CHECK (completed_at IS NULL OR
    (repeat_state IS NOT DISTINCT FROM 'cancelled' AND next_issue IS NULL));
