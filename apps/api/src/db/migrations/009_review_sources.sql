-- Outside review sites (Clutch, GoodFirms, Google ...) a company links on its profile.
-- The company enters link, count and rating; an admin verifies before it counts in the total.
ALTER TABLE companies
  ADD COLUMN services text[] NOT NULL DEFAULT '{}',
  ADD COLUMN industries text[] NOT NULL DEFAULT '{}',
  ADD COLUMN total_review_count int NOT NULL DEFAULT 0,
  ADD COLUMN total_rating numeric(3,2) NOT NULL DEFAULT 0;

CREATE TABLE company_review_sources (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id    uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  platform      text NOT NULL,
  url           text NOT NULL,
  review_count  int NOT NULL CHECK (review_count >= 0),
  rating        numeric(2,1) NOT NULL CHECK (rating >= 0 AND rating <= 5),
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','rejected')),
  admin_note    text,
  submitted_at  timestamptz NOT NULL DEFAULT now(),
  verified_at   timestamptz,
  verified_by   uuid REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (company_id, platform)
);
CREATE INDEX company_review_sources_status_idx ON company_review_sources(status);

UPDATE companies SET total_review_count = review_count, total_rating = rating_avg;
CREATE INDEX companies_total_reviews_idx ON companies(total_review_count DESC);
