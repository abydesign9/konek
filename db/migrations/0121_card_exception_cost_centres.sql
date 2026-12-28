ALTER TABLE card_issue_exceptions
  ADD COLUMN company uuid,
  ADD COLUMN cost_centre uuid,
  ADD COLUMN cost_centre_name text,
  ADD CONSTRAINT card_exception_cost_centre_fk FOREIGN KEY(company,cost_centre) REFERENCES business_books.units(company,id),
  ADD CONSTRAINT card_exception_cost_centre_complete CHECK (
    (company IS NULL AND cost_centre IS NULL AND cost_centre_name IS NULL)
    OR (company IS NOT NULL AND cost_centre IS NOT NULL AND cost_centre_name IS NOT NULL)
  );
