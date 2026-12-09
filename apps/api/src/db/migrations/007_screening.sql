-- Screening: a client asks the platform to screen a developer; the admin sends back a video and the questions asked.
ALTER TABLE orders DROP CONSTRAINT orders_purpose_check;
ALTER TABLE orders ADD CONSTRAINT orders_purpose_check CHECK (purpose IN ('slots','client_hire','featured','screening'));

CREATE TABLE screenings (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_user_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  developer_id    uuid NOT NULL REFERENCES developers(id) ON DELETE CASCADE,
  order_id        uuid REFERENCES orders(id) ON DELETE SET NULL,
  focus           text,
  status          text NOT NULL DEFAULT 'awaiting_payment' CHECK (status IN ('awaiting_payment','paid','completed')),
  video_url       text,
  questions       text,
  admin_note      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  paid_at         timestamptz,
  completed_at    timestamptz
);
CREATE INDEX screenings_client_idx ON screenings(client_user_id, created_at DESC);
CREATE INDEX screenings_status_idx ON screenings(status, created_at DESC);
