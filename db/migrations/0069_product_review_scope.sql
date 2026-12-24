-- Extend the product list without modifying existing review decisions.
ALTER TABLE business_product_reviews DROP CONSTRAINT business_product_reviews_product_check,
  ADD CONSTRAINT business_product_reviews_product_check
  CHECK (product IN ('distributions','collections','cards','travel','funding','vendor_payments'));
