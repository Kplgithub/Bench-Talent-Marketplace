-- Free resources (salary guide, hiring checklist): people give a work email to download.
CREATE TABLE resource_leads (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_slug  text NOT NULL,
  name           text NOT NULL,
  email          text NOT NULL,
  company        text,
  role           text,
  source_path    text,
  downloads      int NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  last_seen_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (resource_slug, email)
);
CREATE INDEX resource_leads_created_idx ON resource_leads(created_at DESC);
