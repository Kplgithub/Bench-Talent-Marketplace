-- Developer Verified badge: the company sends an ID document and a skill test, an admin approves or rejects.
-- Developer intro video: a link (YouTube, Vimeo, Loom and similar) or an uploaded MP4/WebM file.
ALTER TABLE developers
  ADD COLUMN verify_status       text NOT NULL DEFAULT 'none' CHECK (verify_status IN ('none','submitted','verified','rejected')),
  ADD COLUMN verify_id_key       text,
  ADD COLUMN verify_id_name      text,
  ADD COLUMN verify_note         text,
  ADD COLUMN verify_admin_note   text,
  ADD COLUMN verify_submitted_at timestamptz,
  ADD COLUMN verified_at         timestamptz,
  ADD COLUMN intro_video_url     text,
  ADD COLUMN intro_video_key     text;
UPDATE developers SET verify_status='verified', verified_at=COALESCE(updated_at, now()) WHERE verified;
CREATE INDEX developers_verify_idx ON developers(verify_status, verify_submitted_at DESC);

-- 48-hour replacement guarantee. The client asks within the window after a hire; the company offers a replacement.
CREATE TABLE replacement_requests (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  detail_request_id        uuid NOT NULL UNIQUE REFERENCES detail_requests(id) ON DELETE CASCADE,
  client_user_id           uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id               uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  developer_id             uuid NOT NULL REFERENCES developers(id) ON DELETE CASCADE,
  reason                   text NOT NULL CHECK (reason IN ('left','not_joined','not_a_fit')),
  note                     text,
  -- open: waiting for the company; offered: company named a replacement; hired: client hired the replacement;
  -- credit_used: no offer within the time, the client's next hire elsewhere had no hiring fee.
  status                   text NOT NULL DEFAULT 'open' CHECK (status IN ('open','offered','hired','credit_used')),
  replacement_developer_id uuid REFERENCES developers(id) ON DELETE SET NULL,
  offered_at               timestamptz,
  closed_at                timestamptz,
  created_at               timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX replacement_requests_client_idx ON replacement_requests(client_user_id, status);
CREATE INDEX replacement_requests_company_idx ON replacement_requests(company_id, status);

-- The shortlist that a replacement offer opened. Hiring through it has no hiring fee.
ALTER TABLE detail_requests ADD COLUMN replacement_id uuid REFERENCES replacement_requests(id) ON DELETE SET NULL;

INSERT INTO email_templates(key, name, subject, body, placeholders) VALUES ($t$replacement_requested$t$, $t$Replacement asked (company)$t$, $t$Replacement needed for {{developerName}} within {{hours}} hours$t$, $t$Hi {{name}},

The client who hired {{developerName}} has asked for a replacement under the {{hours}}-hour guarantee.

Reason: {{reason}}
{{note}}

Please offer a developer with similar skills from your bench before {{deadline}}. The chat for that developer opens straight away and you do not pay for the shortlist. If no replacement is offered in time, the client may hire from another company.

Offer a replacement: {{requestsUrl}}

The {{siteName}} team$t$, '{name,developerName,hours,reason,note,deadline,requestsUrl}') ON CONFLICT (key) DO NOTHING;
INSERT INTO email_templates(key, name, subject, body, placeholders) VALUES ($t$replacement_offered$t$, $t$Replacement offered (client)$t$, $t${{companyName}} offered {{developerName}} as a replacement$t$, $t$Hi {{name}},

{{companyName}} has offered {{developerName}} as the replacement for {{originalName}}. The chat is already open, and hiring {{developerName}} has no hiring fee.

Open the chat: {{threadUrl}}

The {{siteName}} team$t$, '{name,companyName,developerName,originalName,threadUrl}') ON CONFLICT (key) DO NOTHING;
INSERT INTO email_templates(key, name, subject, body, placeholders) VALUES ($t$developer_verified$t$, $t$Developer verified (company)$t$, $t${{developerName}} is now verified$t$, $t$Hi {{name}},

Our team has checked the ID and skill test of {{developerName}}. The Verified badge now shows on the profile, the search card and in search results.

The {{siteName}} team$t$, '{name,developerName}') ON CONFLICT (key) DO NOTHING;
INSERT INTO email_templates(key, name, subject, body, placeholders) VALUES ($t$developer_verification_rejected$t$, $t$Developer verification not accepted (company)$t$, $t$Verification of {{developerName}} needs another look$t$, $t$Hi {{name}},

We could not verify {{developerName}} yet.

Reason: {{reason}}

You can upload a clearer ID or a new skill test link and send it again: {{developerUrl}}

The {{siteName}} team$t$, '{name,developerName,reason,developerUrl}') ON CONFLICT (key) DO NOTHING;