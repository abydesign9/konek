-- First and final invoices keep the original unique source and balance slots.
-- Only intermediate invoices use these columns. Existing rows stay unchanged.
ALTER TABLE business_books.documents
  ADD COLUMN milestone_quote uuid,
  ADD COLUMN milestone_position smallint,
  ADD CONSTRAINT books_milestone_parent FOREIGN KEY (company,milestone_quote)
    REFERENCES business_books.documents(company,id),
  ADD CONSTRAINT books_milestone_invoice CHECK (
    (milestone_quote IS NULL AND milestone_position IS NULL) OR
    (milestone_quote IS NOT NULL AND milestone_position IS NOT NULL AND
     milestone_position BETWEEN 2 AND 11 AND kind='invoice' AND
     source IS NULL AND balance_quote IS NULL AND series IS NULL AND milestone_quote<>id AND
     (body->>'stage'='milestone' AND
      body->'milestone'->>'position'=milestone_position::text AND
      (body->'milestone'->>'count')::int BETWEEN milestone_position+1 AND 12) IS TRUE));
CREATE UNIQUE INDEX books_milestone_once ON business_books.documents(company,milestone_quote,milestone_position)
  WHERE milestone_quote IS NOT NULL;
