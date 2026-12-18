-- A client can share their shortlist with their team through one private link.
-- The link shows only developer role, skills, experience and availability:
-- never the client's name or company, and never the developer's company.
CREATE TABLE IF NOT EXISTS shortlist_shares (
  client_user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token          text NOT NULL UNIQUE,
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- Saved-search alerts look for developers listed since the last alert. Listing is free
-- (no paid slot starts), so record when each developer was last put in search.
ALTER TABLE developers ADD COLUMN IF NOT EXISTS listed_at timestamptz;
UPDATE developers SET listed_at = COALESCE(updated_at, created_at) WHERE status = 'listed' AND listed_at IS NULL;
