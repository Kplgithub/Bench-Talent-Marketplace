-- 30 days after a client hires a developer, the client gets a check-in ("how is it going?") with a review link.
-- checkin_sent_at makes sure each hire gets the check-in only once.
ALTER TABLE detail_requests ADD COLUMN checkin_sent_at timestamptz;

-- 'company' = the company asked for the review, 'checkin' = the platform asked 30 days after the hire.
ALTER TABLE review_requests ADD COLUMN kind text NOT NULL DEFAULT 'company' CHECK (kind IN ('company','checkin'));

INSERT INTO email_templates(key, name, subject, body, placeholders) VALUES (
  'hire_checkin', '30-day hire check-in (client)', 'How is {{developerName}} doing?',
  E'Hi {{name}},\n\nIt has been {{days}} days since you hired {{developerName}} from {{companyName}}. How is it going?\n\nA short review (1 to 5 stars and a few words) helps other clients choose well and helps {{companyName}} do even better.\n\nWrite your review: {{reviewUrl}}\n\nYour review goes live after a quick check by our team.\n\nThe {{siteName}} team',
  '{name,developerName,companyName,days,reviewUrl}'
) ON CONFLICT (key) DO NOTHING;
