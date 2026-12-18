-- Shortlist -> company pays to open the chat. The amount is held until the client decides:
-- client hires -> it goes to the platform (no refund); client says not hiring -> full refund to the original payment.
ALTER TABLE orders DROP CONSTRAINT orders_purpose_check;
ALTER TABLE orders ADD CONSTRAINT orders_purpose_check CHECK (purpose IN ('slots','client_hire','featured','screening','dev_featured','verification','unlock'));
ALTER TABLE orders ADD COLUMN detail_request_id uuid REFERENCES detail_requests(id) ON DELETE SET NULL;

ALTER TABLE detail_requests
  ADD COLUMN unlock_order_id uuid REFERENCES orders(id),
  ADD COLUMN unlocked_at     timestamptz,
  ADD COLUMN hold_status     text NOT NULL DEFAULT 'none' CHECK (hold_status IN ('none','held','captured','refund_pending','refunded')),
  ADD COLUMN amount_paise    int,
  ADD COLUMN outcome         text CHECK (outcome IN ('hired','not_hired','hired_elsewhere')),
  ADD COLUMN outcome_at      timestamptz,
  ADD COLUMN outcome_note    text;

-- Refunds can now come from a slot (month-end rule) or from a held shortlist payment.
ALTER TABLE refunds ALTER COLUMN slot_id DROP NOT NULL;
ALTER TABLE refunds ADD COLUMN detail_request_id uuid UNIQUE REFERENCES detail_requests(id) ON DELETE SET NULL;
ALTER TABLE refunds ADD COLUMN reason text;
ALTER TABLE refunds ADD CONSTRAINT refunds_source_check CHECK (slot_id IS NOT NULL OR detail_request_id IS NOT NULL);

ALTER TABLE client_hires ADD COLUMN detail_request_id uuid REFERENCES detail_requests(id) ON DELETE SET NULL;

-- Messages that tried to share a phone number, email, link or similar. They are never delivered.
CREATE TABLE chat_flags (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id    uuid NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_side  text NOT NULL CHECK (sender_side IN ('client','company')),
  body         text NOT NULL,
  patterns     text[] NOT NULL,
  status       text NOT NULL DEFAULT 'open' CHECK (status IN ('open','dismissed','suspended')),
  reviewed_by  uuid REFERENCES users(id),
  reviewed_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chat_flags_user_idx ON chat_flags(user_id, created_at DESC);
CREATE INDEX chat_flags_open_idx ON chat_flags(status, created_at DESC);

-- Client pays at hire time (amount set by the admin). Turned on now; an amount of 0 means no charge.
-- A starting hire charge of Rs 4,999 when none was set; the admin changes it under Plans & payments.
UPDATE settings SET value = value || '{"clientHireChargeEnabled": true}'::jsonb WHERE key='billing';
UPDATE settings SET value = value || '{"clientHireChargePaise": 499900}'::jsonb WHERE key='billing' AND COALESCE((value->>'clientHireChargePaise')::int, 0) = 0;
UPDATE settings SET value = value || jsonb_build_object('unlockPricePaise', COALESCE((value->>'pricePerDeveloperPaise')::int, 99900)) WHERE key='billing' AND NOT (value ? 'unlockPricePaise');

-- Email texts for the new flow.
UPDATE email_templates SET subject='{{developerName}} was shortlisted by a client',
  body=E'Hi {{name}},\n\nGood news: a client has shortlisted {{developerName}} on {{siteName}}.\n\nTo start talking with the client, open the request and pay to unlock the chat. Your payment is held by {{siteName}}: if the client hires {{developerName}} it is kept as our fee, and if the client decides not to hire, the full amount goes back to the same account you paid from.\n\nOpen your shortlists: {{requestsUrl}}\n\nThe {{siteName}} team',
  placeholders='{name,developerName,requestsUrl}'
  WHERE key='details_requested';
UPDATE email_templates SET subject='The company opened a chat about {{developerName}}',
  body=E'Hi {{name}},\n\n{{companyName}} has opened a chat with you about {{developerName}}. You can now see the company details and talk to them on {{siteName}}.\n\nOpen your shortlist: {{shortlistUrl}}\n\nThe {{siteName}} team'
  WHERE key='details_approved';
UPDATE email_templates SET body=E'Hi {{name}},\n\n{{companyName}} would like to hear how it went with {{developerName}}. Could you share a short review of your experience (1 to 5 stars and a few words)?\n\nLeave your review: {{reviewUrl}}\n\nYour review goes live after a quick check by our team.\n\nThe {{siteName}} team'
  WHERE key='review_request';
UPDATE email_templates SET body=E'Hi {{name}},\n\n{{clientName}} has sent an offer for {{developerName}}: start {{startDate}}, {{duration}} month(s). Open the conversation to accept or decline it. After you accept, the client completes the hire on {{siteName}}.\n\n{{threadUrl}}\n\nThe {{siteName}} team'
  WHERE key='offer_received';
UPDATE email_templates SET body=E'Hi {{name}},\n\nGood news: the company accepted your offer for {{developerName}}. {{note}}\n\nOpen the chat and press Hire to complete the hire:\n{{threadUrl}}\n\nThe {{siteName}} team'
  WHERE key='offer_accepted';

-- Chats now stay open for good, so earlier closed chats are opened again.
UPDATE threads SET status='active', closed_at=NULL, closed_by=NULL WHERE status='closed';
