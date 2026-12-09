-- A chat stays active until the client or the company closes it.
ALTER TABLE threads
  ADD COLUMN status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed')),
  ADD COLUMN closed_at timestamptz,
  ADD COLUMN closed_by uuid REFERENCES users(id);
