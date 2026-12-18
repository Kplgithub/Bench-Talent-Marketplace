-- Site analytics for the admin: where visitors and leads come from, and what they ask for.
-- One row per browser session (the first page someone opens). No cookies and no raw IP: a daily salted hash only.
CREATE TABLE site_visits (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_hash  text NOT NULL,
  is_returning  boolean NOT NULL DEFAULT false,  -- the browser had visited before
  source        text NOT NULL DEFAULT 'direct',  -- google, linkedin, whatsapp, direct, other, or the utm_source
  campaign      text,                            -- utm_campaign
  medium        text,                            -- utm_medium
  referrer_host text,
  landing_path  text,
  device        text NOT NULL DEFAULT 'desktop',
  country       text,
  city          text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX site_visits_created_idx ON site_visits(created_at);

-- The first visit of the browser that signed up / wrote in. This is how a lead is tied to its source.
ALTER TABLE users ADD COLUMN first_visit_id uuid REFERENCES site_visits(id) ON DELETE SET NULL;
ALTER TABLE contact_messages ADD COLUMN visit_id uuid REFERENCES site_visits(id) ON DELETE SET NULL;
ALTER TABLE oauth_states ADD COLUMN visit_id uuid;

-- Which skills a search asked for (read from the search words or the skill filter).
ALTER TABLE search_log ADD COLUMN skill_ids int[] NOT NULL DEFAULT '{}';
ALTER TABLE search_log ADD COLUMN client_user_id uuid REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX search_log_created_idx ON search_log(created_at);
