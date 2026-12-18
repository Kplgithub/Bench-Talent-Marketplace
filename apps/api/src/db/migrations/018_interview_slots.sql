-- Interview calendar: weekly interview hours per developer, and booked interviews (one booking per developer and time).
ALTER TABLE developers ADD COLUMN interview_hours jsonb;

CREATE TABLE interviews (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id     uuid NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  developer_id  uuid NOT NULL REFERENCES developers(id) ON DELETE CASCADE,
  message_id    uuid REFERENCES messages(id) ON DELETE SET NULL,
  booked_by     uuid NOT NULL REFERENCES users(id),
  starts_at     timestamptz NOT NULL,
  ends_at       timestamptz NOT NULL,
  meeting_link  text NOT NULL,
  from_slot     boolean NOT NULL DEFAULT false,
  status        text NOT NULL DEFAULT 'booked' CHECK (status IN ('booked','cancelled')),
  cancelled_by  uuid REFERENCES users(id),
  cancelled_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX interviews_dev_time_uq ON interviews(developer_id, starts_at) WHERE status = 'booked';
CREATE INDEX interviews_thread_idx ON interviews(thread_id);
