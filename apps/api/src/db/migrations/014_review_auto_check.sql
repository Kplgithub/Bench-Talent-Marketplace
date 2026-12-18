-- Review counts are read automatically from each platform (official API where there is one,
-- otherwise the public profile page). These columns record the last automatic check.
ALTER TABLE company_review_sources
  ADD COLUMN auto_checked_at timestamptz,
  ADD COLUMN auto_status text CHECK (auto_status IN ('ok', 'failed')),
  ADD COLUMN auto_error text,
  ADD COLUMN auto_method text;
