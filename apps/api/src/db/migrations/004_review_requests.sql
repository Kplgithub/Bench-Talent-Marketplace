-- A company can ask a client for a review once a developer is hired. Low reviews can be sent to the team for removal.
CREATE TABLE review_requests (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id     uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  client_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  developer_id   uuid NOT NULL REFERENCES developers(id) ON DELETE CASCADE,
  thread_id      uuid REFERENCES threads(id) ON DELETE SET NULL,
  status         text NOT NULL DEFAULT 'open' CHECK (status IN ('open','done','dismissed')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  completed_at   timestamptz,
  UNIQUE (company_id, client_user_id, developer_id)
);
CREATE INDEX review_requests_client_idx ON review_requests(client_user_id, status);

ALTER TABLE reviews
  ADD COLUMN request_id uuid REFERENCES review_requests(id) ON DELETE SET NULL,
  ADD COLUMN removal_requested_at timestamptz,
  ADD COLUMN removal_reason text;
