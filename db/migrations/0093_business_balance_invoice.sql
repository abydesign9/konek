-- The deposit takes the existing unique (company, source, kind) invoice slot.
-- A separate reference permits exactly one balance invoice without weakening that index.
ALTER TABLE business_books.documents
  ADD COLUMN balance_quote uuid,
  ADD CONSTRAINT books_balance_parent FOREIGN KEY (company,balance_quote)
    REFERENCES business_books.documents(company,id),
  ADD CONSTRAINT books_balance_once UNIQUE (company,balance_quote),
  ADD CONSTRAINT books_balance_invoice CHECK (balance_quote IS NULL OR
    (kind='invoice' AND source IS NULL AND series IS NULL AND balance_quote<>id));
