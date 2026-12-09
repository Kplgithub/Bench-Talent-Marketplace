-- A client who shortlists a developer sends a request. The company approves it (paying for the developer's month)
-- and only then does the client see the company name and contact.
CREATE TABLE detail_requests (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  developer_id   uuid NOT NULL REFERENCES developers(id) ON DELETE CASCADE,
  company_id     uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  status         text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  decided_at     timestamptz,
  UNIQUE (client_user_id, developer_id)
);
CREATE INDEX detail_requests_company_idx ON detail_requests(company_id, status);
