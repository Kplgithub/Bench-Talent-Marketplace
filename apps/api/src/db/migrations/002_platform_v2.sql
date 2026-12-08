-- Platform v2: blog, analytics, hiring, requirements, team, featured, notifications, OAuth

-- Users: social login + team members ---------------------------------------
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ADD COLUMN auth_provider text, ADD COLUMN provider_id text, ADD COLUMN lang text NOT NULL DEFAULT 'en';
CREATE UNIQUE INDEX users_provider_idx ON users(auth_provider, provider_id) WHERE auth_provider IS NOT NULL;

CREATE TABLE company_members (
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  member_role text NOT NULL DEFAULT 'member' CHECK (member_role IN ('owner','member')),
  invited_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, user_id)
);
CREATE UNIQUE INDEX company_members_user_idx ON company_members(user_id);
INSERT INTO company_members(company_id, user_id, member_role) SELECT id, owner_user_id, 'owner' FROM companies;

-- Companies: verification documents, featured listing -----------------------
ALTER TABLE companies
  ADD COLUMN verification_doc_key text,
  ADD COLUMN verification_doc_name text,
  ADD COLUMN verification_status text NOT NULL DEFAULT 'none' CHECK (verification_status IN ('none','submitted','verified','rejected')),
  ADD COLUMN verification_note text,
  ADD COLUMN verification_submitted_at timestamptz,
  ADD COLUMN featured_until timestamptz;
CREATE INDEX companies_featured_idx ON companies(featured_until) WHERE featured_until IS NOT NULL;

-- Developers: availability, rates, verification -----------------------------
ALTER TABLE developers
  ADD COLUMN available_from date,
  ADD COLUMN engagement text NOT NULL DEFAULT 'full-time' CHECK (engagement IN ('full-time','part-time','both')),
  ADD COLUMN notice_days int NOT NULL DEFAULT 0,
  ADD COLUMN rate_monthly_paise int,
  ADD COLUMN rate_hourly_paise int,
  ADD COLUMN skill_test_url text,
  ADD COLUMN skill_test_note text,
  ADD COLUMN verified boolean NOT NULL DEFAULT false;

-- Orders: featured listing purpose -------------------------------------------
ALTER TABLE orders DROP CONSTRAINT orders_purpose_check;
ALTER TABLE orders ADD CONSTRAINT orders_purpose_check CHECK (purpose IN ('slots','client_hire','featured'));
ALTER TABLE orders ADD COLUMN featured_days int;

-- Chat: offer cards ----------------------------------------------------------
ALTER TABLE messages DROP CONSTRAINT messages_kind_check;
ALTER TABLE messages ADD CONSTRAINT messages_kind_check CHECK (kind IN ('text','interview','offer','system'));
ALTER TABLE messages ADD COLUMN offer_id uuid;

CREATE TABLE offers (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id       uuid NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  client_user_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id      uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  developer_id    uuid NOT NULL REFERENCES developers(id) ON DELETE CASCADE,
  start_date      date NOT NULL,
  duration_months int NOT NULL,
  engagement      text NOT NULL DEFAULT 'full-time' CHECK (engagement IN ('full-time','part-time')),
  rate_paise      int NOT NULL,
  rate_unit       text NOT NULL DEFAULT 'month' CHECK (rate_unit IN ('month','hour')),
  note            text,
  status          text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent','accepted','rejected','withdrawn')),
  response_note   text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  responded_at    timestamptz
);
CREATE INDEX offers_thread_idx ON offers(thread_id, created_at DESC);
CREATE INDEX offers_company_idx ON offers(company_id, status);

-- Requirements and proposals -------------------------------------------------
CREATE TABLE requirements (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_user_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title           text NOT NULL,
  description     text NOT NULL,
  skills          text[] NOT NULL DEFAULT '{}',
  skill_ids       int[] NOT NULL DEFAULT '{}',
  min_years       int NOT NULL DEFAULT 0,
  budget_paise    int,
  budget_unit     text NOT NULL DEFAULT 'month' CHECK (budget_unit IN ('month','hour')),
  engagement      text NOT NULL DEFAULT 'full-time' CHECK (engagement IN ('full-time','part-time','both')),
  start_date      date,
  duration_months int,
  status          text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  closed_at       timestamptz
);
CREATE INDEX requirements_status_idx ON requirements(status, created_at DESC);
CREATE INDEX requirements_skill_ids_idx ON requirements USING gin(skill_ids);

CREATE TABLE proposals (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requirement_id  uuid NOT NULL REFERENCES requirements(id) ON DELETE CASCADE,
  company_id      uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  developer_id    uuid NOT NULL REFERENCES developers(id) ON DELETE CASCADE,
  sent_by         uuid NOT NULL REFERENCES users(id),
  message         text NOT NULL,
  rate_paise      int,
  rate_unit       text NOT NULL DEFAULT 'month' CHECK (rate_unit IN ('month','hour')),
  available_from  date,
  status          text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent','shortlisted','declined')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (requirement_id, developer_id)
);
CREATE INDEX proposals_company_idx ON proposals(company_id, created_at DESC);

-- Saved search alerts --------------------------------------------------------
ALTER TABLE saved_searches ADD COLUMN alert boolean NOT NULL DEFAULT false, ADD COLUMN last_alerted_at timestamptz;

-- Company analytics events ---------------------------------------------------
CREATE TABLE company_events (
  id           bigserial PRIMARY KEY,
  company_id   uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  developer_id uuid REFERENCES developers(id) ON DELETE SET NULL,
  kind         text NOT NULL CHECK (kind IN ('search_appearance','profile_view','chat_started','interview','offer','hired','proposal')),
  actor_user_id uuid,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX company_events_idx ON company_events(company_id, created_at DESC);
CREATE INDEX company_events_kind_idx ON company_events(company_id, kind, created_at DESC);

-- Blog -----------------------------------------------------------------------
CREATE TABLE blog_categories (
  id          serial PRIMARY KEY,
  name        text NOT NULL UNIQUE,
  slug        text NOT NULL UNIQUE,
  description text,
  sort_order  int NOT NULL DEFAULT 100
);

CREATE TABLE blog_posts (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title            text NOT NULL,
  slug             text NOT NULL UNIQUE,
  excerpt          text NOT NULL DEFAULT '',
  body_html        text NOT NULL DEFAULT '',
  body_text        text NOT NULL DEFAULT '',
  cover_key        text,
  cover_alt        text,
  category_id      int REFERENCES blog_categories(id) ON DELETE SET NULL,
  tags             text[] NOT NULL DEFAULT '{}',
  author_user_id   uuid REFERENCES users(id) ON DELETE SET NULL,
  author_name      text NOT NULL DEFAULT '',
  seo_title        text,
  seo_description  text,
  status           text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','scheduled','published','archived')),
  published_at     timestamptz,
  reading_minutes  int NOT NULL DEFAULT 1,
  view_count       int NOT NULL DEFAULT 0,
  search_tsv       tsvector,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX blog_posts_pub_idx ON blog_posts(status, published_at DESC);
CREATE INDEX blog_posts_tsv_idx ON blog_posts USING gin(search_tsv);
CREATE INDEX blog_posts_tags_idx ON blog_posts USING gin(tags);

CREATE TABLE blog_images (
  key        text PRIMARY KEY,
  post_id    uuid REFERENCES blog_posts(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE blog_views (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id        uuid NOT NULL REFERENCES blog_posts(id) ON DELETE CASCADE,
  visitor_hash   text NOT NULL,                 -- daily salted hash of ip + user agent; never the raw ip
  is_unique_day  boolean NOT NULL DEFAULT true,
  source         text NOT NULL DEFAULT 'direct', -- google, bing, whatsapp, linkedin, facebook, twitter, internal, other, direct
  referrer_host  text,
  device         text NOT NULL DEFAULT 'desktop', -- desktop, mobile, tablet
  country        text,
  city           text,
  read_seconds   int NOT NULL DEFAULT 0,
  scroll_percent int NOT NULL DEFAULT 0,
  completed      boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX blog_views_post_idx ON blog_views(post_id, created_at DESC);
CREATE INDEX blog_views_day_idx ON blog_views(created_at);

-- Notifications (SMS / WhatsApp) ---------------------------------------------
CREATE TABLE notification_log (
  id         bigserial PRIMARY KEY,
  channel    text NOT NULL CHECK (channel IN ('whatsapp','sms')),
  provider   text NOT NULL,
  to_phone   text NOT NULL,
  kind       text NOT NULL,
  body       text NOT NULL,
  status     text NOT NULL CHECK (status IN ('sent','failed','logged')),
  error      text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- OAuth state (short-lived) --------------------------------------------------
CREATE TABLE oauth_states (
  state      text PRIMARY KEY,
  provider   text NOT NULL,
  role       text NOT NULL,
  next_path  text,
  created_at timestamptz NOT NULL DEFAULT now()
);
