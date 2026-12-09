-- Logos the admin uploads for the homepage logo wall ("Some of the companies on BenchHire").
-- Only companies on BenchHire, or companies that agreed, should be added here.
CREATE TABLE homepage_logos (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  link        text,
  logo_key    text NOT NULL,
  position    integer NOT NULL DEFAULT 100,
  visible     boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX homepage_logos_order ON homepage_logos (position, created_at);
