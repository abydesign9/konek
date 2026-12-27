ALTER TABLE business_books.customer_files
 ADD COLUMN mime text NOT NULL DEFAULT 'text/plain' CHECK(mime IN ('text/plain','application/pdf','image/png','image/jpeg')),
 DROP CONSTRAINT customer_files_size_bytes_check,
 ADD CONSTRAINT books_customer_size CHECK(size_bytes>=1 AND size_bytes<=CASE WHEN mime='text/plain' THEN 32768 ELSE 2097152 END);
