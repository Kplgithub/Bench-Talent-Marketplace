-- BenchHire initial schema
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         citext NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role          text NOT NULL CHECK (role IN ('client','company','admin')),
  name          text NOT NULL,
  phone         text,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  permissions   text[] NOT NULL DEFAULT '{}',      -- admins only; '*' = all
  reset_token_hash text,
  reset_expires_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);

CREATE TABLE clients (
  user_id      uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  company_name text
);

CREATE TABLE companies (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id     uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name              text NOT NULL,
  slug              text NOT NULL UNIQUE,
  contact_person    text NOT NULL,
  work_email        citext NOT NULL,
  phone             text NOT NULL,
  linkedin_url      text,
  logo_key          text,
  about             text,
  website           text,
  location          text,
  team_size         text,
  technologies      text[] NOT NULL DEFAULT '{}',
  years_in_business int,
  status            text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','suspended')),
  verified          boolean NOT NULL DEFAULT false,
  completeness      int NOT NULL DEFAULT 0,
  rating_avg        numeric(3,2) NOT NULL DEFAULT 0,
  review_count      int NOT NULL DEFAULT 0,
  complete_dev_count int NOT NULL DEFAULT 0,
  strength          numeric(6,4) NOT NULL DEFAULT 0,
  created_at        timestamptz NOT NULL DEFAULT now(),
  approved_at       timestamptz
);
CREATE INDEX companies_status_idx ON companies(status);

CREATE TABLE skills (
  id            serial PRIMARY KEY,
  name          text NOT NULL UNIQUE,
  slug          text NOT NULL UNIQUE,
  synonyms      text[] NOT NULL DEFAULT '{}',
  is_popular    boolean NOT NULL DEFAULT false,
  has_landing   boolean NOT NULL DEFAULT false,
  sort_order    int NOT NULL DEFAULT 100,
  landing       jsonb,                -- { title, metaDescription, intro, sections:[{heading, paragraphs[]}], faq:[{q,a}] }
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE SEQUENCE developer_platform_seq START 1001;

CREATE TABLE developers (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  peid            text UNIQUE,
  platform_id     text NOT NULL UNIQUE DEFAULT ('BH-' || nextval('developer_platform_seq')),
  name            text NOT NULL,
  mobile          text,
  email           citext,
  role_title      text NOT NULL,
  exp_months      int NOT NULL DEFAULT 0,
  skills          jsonb NOT NULL DEFAULT '[]',  -- [{skillId, name, years}]
  skill_ids       int[] NOT NULL DEFAULT '{}',
  education       jsonb NOT NULL DEFAULT '[]',  -- [{degree, institute, year}]
  work_experience jsonb NOT NULL DEFAULT '[]',  -- [{employer, role, from, to}]
  projects        jsonb NOT NULL DEFAULT '[]',  -- [{name, description, technologies[]}]
  resume_key      text,
  status          text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','listed','hidden','hired','removed')),
  profile_complete boolean NOT NULL DEFAULT false,
  peid_invited_at timestamptz,
  hired_at        timestamptz,
  search_tsv      tsvector,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX developers_company_idx ON developers(company_id);
CREATE INDEX developers_status_idx ON developers(status);
CREATE INDEX developers_skill_ids_idx ON developers USING gin(skill_ids);
CREATE INDEX developers_tsv_idx ON developers USING gin(search_tsv);

-- Billing ------------------------------------------------------------------
CREATE TABLE settings (
  key   text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE orders (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id          uuid REFERENCES companies(id) ON DELETE SET NULL,
  client_user_id      uuid REFERENCES users(id) ON DELETE SET NULL,
  purpose             text NOT NULL DEFAULT 'slots' CHECK (purpose IN ('slots','client_hire')),
  developer_id        uuid REFERENCES developers(id) ON DELETE SET NULL, -- client_hire only
  slots               int NOT NULL DEFAULT 0,
  unit_price_paise    int NOT NULL,
  amount_paise        int NOT NULL,
  currency            text NOT NULL DEFAULT 'INR',
  razorpay_order_id   text NOT NULL UNIQUE,
  razorpay_payment_id text UNIQUE,
  status              text NOT NULL DEFAULT 'created' CHECK (status IN ('created','paid','failed')),
  created_at          timestamptz NOT NULL DEFAULT now(),
  paid_at             timestamptz
);
CREATE INDEX orders_company_idx ON orders(company_id);

CREATE TABLE slots (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id    uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  order_id      uuid NOT NULL REFERENCES orders(id),
  price_paise   int NOT NULL,
  status        text NOT NULL DEFAULT 'available' CHECK (status IN ('available','active','closed')),
  developer_id  uuid REFERENCES developers(id) ON DELETE SET NULL,
  starts_at     timestamptz,
  ends_at       timestamptz,
  outcome       text CHECK (outcome IN ('hired','refunded','refund_failed','no_refund')),
  closed_at     timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX slots_company_idx ON slots(company_id, status);
CREATE INDEX slots_due_idx ON slots(ends_at) WHERE status = 'active';
CREATE UNIQUE INDEX slots_one_active_per_dev ON slots(developer_id) WHERE status = 'active';

CREATE TABLE refunds (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_id            uuid NOT NULL UNIQUE REFERENCES slots(id),
  order_id           uuid NOT NULL REFERENCES orders(id),
  company_id         uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  amount_paise       int NOT NULL,
  percent            int NOT NULL,
  razorpay_refund_id text UNIQUE,
  status             text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processed','failed')),
  attempts           int NOT NULL DEFAULT 0,
  last_error         text,
  emailed_at         timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  processed_at       timestamptz
);

CREATE SEQUENCE invoice_seq START 1;
CREATE TABLE invoices (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number       text NOT NULL UNIQUE,
  order_id     uuid NOT NULL UNIQUE REFERENCES orders(id),
  company_id   uuid REFERENCES companies(id) ON DELETE SET NULL,
  client_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  amount_paise int NOT NULL,
  data         jsonb NOT NULL,       -- billed-to snapshot, line items
  issued_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ledger_entries (
  id           bigserial PRIMARY KEY,
  company_id   uuid REFERENCES companies(id) ON DELETE SET NULL,
  client_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  kind         text NOT NULL CHECK (kind IN ('payment','refund')),
  amount_paise int NOT NULL,          -- positive for payment, negative for refund
  order_id     uuid REFERENCES orders(id),
  refund_id    uuid REFERENCES refunds(id),
  note         text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, order_id, refund_id)
);

CREATE TABLE webhook_events (
  id          text PRIMARY KEY,
  event       text NOT NULL,
  payload     jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);

CREATE TABLE client_hires (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  developer_id  uuid NOT NULL REFERENCES developers(id) ON DELETE CASCADE,
  order_id      uuid REFERENCES orders(id),
  status        text NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment','paid')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_user_id, developer_id)
);

-- Client features ---------------------------------------------------------
CREATE TABLE shortlists (
  client_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  developer_id   uuid NOT NULL REFERENCES developers(id) ON DELETE CASCADE,
  created_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (client_user_id, developer_id)
);

CREATE TABLE saved_searches (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind           text NOT NULL CHECK (kind IN ('text','jd')),
  query          text,
  jd_text        text,
  jd_filename    text,
  parsed         jsonb NOT NULL DEFAULT '{}',
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- Chat ----------------------------------------------------------------------
CREATE TABLE threads (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id             uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  developer_id           uuid NOT NULL REFERENCES developers(id) ON DELETE CASCADE,
  last_message_at        timestamptz,
  client_last_read_at    timestamptz,
  company_last_read_at   timestamptz,
  client_last_emailed_at timestamptz,
  company_last_emailed_at timestamptz,
  client_messages        int NOT NULL DEFAULT 0,
  company_messages       int NOT NULL DEFAULT 0,
  reported               boolean NOT NULL DEFAULT false,
  report_reason          text,
  reported_by            uuid REFERENCES users(id),
  reported_at            timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_user_id, developer_id)
);
CREATE INDEX threads_company_idx ON threads(company_id, last_message_at DESC);

CREATE TABLE messages (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id      uuid NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  sender_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_side    text NOT NULL CHECK (sender_side IN ('client','company')),
  kind           text NOT NULL DEFAULT 'text' CHECK (kind IN ('text','interview')),
  body           text NOT NULL DEFAULT '',
  interview      jsonb,               -- { scheduledAt, meetingLink, note }
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_thread_idx ON messages(thread_id, created_at);

-- Reviews -------------------------------------------------------------------
CREATE TABLE reviews (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id     uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  client_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  thread_id      uuid NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  rating         int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title          text,
  body           text NOT NULL,
  status         text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','removed')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, client_user_id)
);

CREATE TABLE review_reports (
  id          bigserial PRIMARY KEY,
  review_id   uuid NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  reporter_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason      text NOT NULL,
  resolved    boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (review_id, reporter_user_id)
);

-- Content, SEO, email --------------------------------------------------------
CREATE TABLE site_content (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE seo_pages (
  path        text PRIMARY KEY,
  title       text,
  description text,
  noindex     boolean NOT NULL DEFAULT false,
  in_sitemap  boolean NOT NULL DEFAULT true,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE redirects (
  from_path  text PRIMARY KEY,
  to_path    text NOT NULL,
  status_code int NOT NULL DEFAULT 301 CHECK (status_code IN (301,302,307,308)),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE email_templates (
  key         text PRIMARY KEY,
  name        text NOT NULL,
  subject     text NOT NULL,
  body        text NOT NULL,         -- plain text with {{placeholders}}; rendered into HTML layout
  placeholders text[] NOT NULL DEFAULT '{}',
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE email_log (
  id          bigserial PRIMARY KEY,
  to_email    text NOT NULL,
  template_key text,
  subject     text NOT NULL,
  body_text   text,
  status      text NOT NULL CHECK (status IN ('sent','failed','logged')),
  error       text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE search_log (
  id         bigserial PRIMARY KEY,
  kind       text NOT NULL,
  query      text,
  result_count int,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE contact_messages (
  id         bigserial PRIMARY KEY,
  name       text NOT NULL,
  email      text NOT NULL,
  subject    text,
  message    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
