-- The Google listing an admin picked for a company, so the right office is always read.
ALTER TABLE company_review_sources ADD COLUMN place_id text;
