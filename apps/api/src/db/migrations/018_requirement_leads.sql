-- "Post a requirement" without an account: a company says which developer it needs and sees
-- matching developers straight away. Each lead is shown to the admin, and the person who posted
-- it gets an email whenever a new matching developer is listed (until they turn alerts off).
CREATE TABLE IF NOT EXISTS requirement_leads (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token           uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(), -- private link to the matches page and the alert switch
  name            text NOT NULL,
  email           citext NOT NULL,
  company_name    text NOT NULL,
  skills          text[] NOT NULL DEFAULT '{}',
  skill_ids       int[] NOT NULL DEFAULT '{}',
  min_years       int NOT NULL DEFAULT 0,
  budget_paise    int,
  budget_unit     text NOT NULL DEFAULT 'month' CHECK (budget_unit IN ('month','hour')),
  engagement      text NOT NULL DEFAULT 'full-time' CHECK (engagement IN ('full-time','part-time','both')),
  city            text,
  notes           text,
  match_count     int NOT NULL DEFAULT 0,
  alerts          boolean NOT NULL DEFAULT true,
  last_alerted_at timestamptz NOT NULL DEFAULT now(),
  status          text NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','converted','closed')),
  admin_note      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS requirement_leads_created_idx ON requirement_leads(created_at DESC);
CREATE INDEX IF NOT EXISTS requirement_leads_alerts_idx ON requirement_leads(alerts) WHERE alerts;

-- Requirements posted from a client account get the same "new matching developer" email.
ALTER TABLE requirements ADD COLUMN IF NOT EXISTS alerts boolean NOT NULL DEFAULT true;
ALTER TABLE requirements ADD COLUMN IF NOT EXISTS last_alerted_at timestamptz;
UPDATE requirements SET last_alerted_at = now() WHERE last_alerted_at IS NULL;
ALTER TABLE requirements ALTER COLUMN last_alerted_at SET DEFAULT now();
ALTER TABLE requirements ALTER COLUMN last_alerted_at SET NOT NULL;

-- Developers are told (once per client) when a client shortlists them.
ALTER TABLE shortlists ADD COLUMN IF NOT EXISTS developer_alerted_at timestamptz;
