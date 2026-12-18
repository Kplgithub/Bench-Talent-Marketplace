# BenchHire

A two-sided marketplace that turns idle bench developers at IT companies into hired developers. IT companies list their bench developers; clients search by skill or job description, chat with the company, schedule interviews and hire.

The product name comes from one config value (`BRAND_NAME` / `NEXT_PUBLIC_BRAND_NAME` in `.env`). The logo is a text wordmark until the real logo is ready (Admin > Settings > Logo image URL).

## What is in the repo

```
apps/api        Express + TypeScript API, Socket.io chat, jobs, migrations, seed, tests
apps/web        Next.js (App Router) website, client area, company area, admin panel
packages/shared Brand name, constants, formatting and contact-masking shared by both apps
e2e             Playwright end-to-end tests (desktop + mobile) and screenshots
deploy          Nginx, PM2, Docker and the deploy script used by GitHub Actions
```

## Run it locally

Requirements: Node 20+ and PostgreSQL 14+.

```bash
cp .env.example .env            # defaults work for local development
createdb benchhire              # or any database matching DATABASE_URL
npm install
npm run build -w @benchhire/shared
npm run seed                    # migrations + reference data + demo data (SEED_DEMO=true)
npm run dev                     # API on :4000, website on :3000
```

Open http://localhost:3000. The admin panel has its own address: http://admin.localhost:3000 (live: admin.<your domain>, or set ADMIN_HOST). It is not served on the website address.

Demo logins (password `Demo@12345` unless noted):

| Role    | Email                        | Notes                                   |
| ------- | ---------------------------- | --------------------------------------- |
| Admin   | admin@example.com            | password `Admin@12345` (from `.env`)    |
| Company | priya@nimbus.example.com     | Nimbus Softworks, approved, 4 developers |
| Company | amit@kestrel.example.com     | Kestrel Digital, approved               |
| Company | ravi@orbit.example.com       | Orbit Tech Labs, approved               |
| Company | deepak@sunrise.example.com   | Sunrise Infotech, waiting for approval  |
| Client  | rahul@client.example.com     | has a chat, shortlist and a review      |
| Client  | fatima@client.example.com    |                                         |

In development nothing external is needed: emails are logged to the `email_log` table (visible under Admin > Email templates), payments run in Razorpay mock mode, files are stored under `./storage`, and PEID uses the mock adapter (try PEID `PEID-100245` or `PEID-100311` in the company area).

Useful commands:

```bash
npm test                 # API unit + integration tests (needs the database)
npm run typecheck        # both apps
npm run seed:reset       # drop everything and seed again
npm run seed:test-accounts # one full test client + one full test company (logins printed at the end)
npm run jobs -w @benchhire/api   # run the month-end refund job once by hand
PW_CHANNEL=chrome npx playwright test   # end-to-end tests against the running site (start it with ADMIN_HOST=127.0.0.1)
```

## How the main pieces work

**Search and matching.** `apps/api/src/services/search.ts` reads skills (through the admin-managed synonym dictionary), role and years from a phrase or a JD (PDF, DOCX, TXT). Match percent = 60% skill coverage (with years credit per skill) + 20% role fit + 20% experience fit. Ties within five points are broken by company strength (profile completeness, rating, review count, complete developer profiles). Results come back as best 2, next 3, then the rest up to 20.

**Privacy.** The API serialises developers differently per viewer (`services/developers.ts`): visitors get name, experience, skills and match; clients also get education, projects, work history, company name and contact person; mobile, email, resume and company phone/email/LinkedIn are returned only to the owning company. Chat and review text is passed through `maskContactDetails`, so phone numbers, emails and outside links never reach the other side. Developer profiles and all logged-in areas are `noindex`.

**Billing.** One admin-set price per developer per month (Admin > Plans & payments). A company buys slots through Razorpay Orders; the webhook and the checkout callback both go through `markOrderPaid`, which is idempotent. Listing a developer consumes a slot for `listingDays` (30). Every 15 minutes `processDueSlots` closes ended slots: if the developer was not marked hired, it creates a refund of `refundPercent` (50%) through the Razorpay Refunds API, writes the ledger and emails the company. Refunds are retried safely (advisory lock, adoption of an existing gateway refund by note) and can be retried from the admin panel. An invoice is generated for every payment.

**Chat.** Socket.io with cookie auth. One thread per client and developer, saved history, unread counts, typing and seen state. The other side is emailed on new messages, throttled per thread (`CHAT_EMAIL_THROTTLE_MINUTES`). Interview invites are messages of kind `interview` rendered as a card.

**PEID.** `apps/api/src/services/peid/` has the adapter interface, an HTTP implementation (`PEID_API_BASE_URL`, `PEID_API_KEY`) and a mock used until those are set. "Create PEID and email the developer" uses the `peid_invite` template, editable in Admin > Email templates.

**Content and SEO.** Every heading and paragraph of the public site is editable in Admin > Website content (stored as JSON over the defaults in `content-defaults.ts`). Titles, descriptions, noindex and redirects per path are in Admin > SEO. `sitemap.xml` and `robots.txt` are generated; pages carry Organization, WebSite, FAQPage, BreadcrumbList and ItemList JSON-LD.

## Deploy

Step-by-step server guide (Hinglish, IP without a domain or SSL): [DEPLOY.md](DEPLOY.md).

Secrets live only in environment variables; `.env.example` lists every one.

**PM2 + Nginx (default).** On the server: install Node 22, PostgreSQL and Nginx, clone the repo, create `.env`, then:

```bash
bash deploy/deploy.sh                 # npm ci, build, migrate, seed reference data, pm2 start/reload
sudo cp deploy/nginx.conf /etc/nginx/sites-available/benchhire && sudo ln -s /etc/nginx/sites-available/benchhire /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d example.com    # TLS
```

Nginx sends `/api/` and `/socket.io/` to the API on :4000 and everything else to Next.js on :3000, so cookies stay first-party. Keep the API at one PM2 instance (Socket.io rooms and the refund job expect a single process).

**Docker.** `DEPLOY_MODE=docker bash deploy/deploy.sh` or `docker compose -f deploy/docker-compose.yml up -d` builds `deploy/Dockerfile.api` and `deploy/Dockerfile.web` with a Postgres container. Put Nginx in front the same way.

**GitHub Actions.** `.github/workflows/ci.yml` runs audit, typecheck, API tests, builds and the Playwright end-to-end suite on every push and pull request. On pushes to `main` it deploys over SSH when the `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_KEY` and `DEPLOY_PATH` secrets are set, otherwise the deploy job is skipped.

**Razorpay.** Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, and register `https://your-domain/api/payments/webhook` in the Razorpay dashboard with `RAZORPAY_WEBHOOK_SECRET` for the events `payment.captured`, `payment.failed`, `refund.processed` and `refund.failed`.

## Step summaries

1. **Design system.** Plain CSS in `apps/web/app/globals.css`: ink navy, warm ivory, one copper accent, Fraunces serif headlines, Source Sans body, cards, buttons, forms, tables, skeleton loaders and image slots for Adobe artwork. Run: `npm run dev`, open any page.
2. **Database, API, auth and roles.** PostgreSQL schema in `apps/api/src/db/migrations/001_init.sql`, Express API with JWT in httpOnly cookies, roles visitor/client/company/admin, admin permissions per section. Run: `npm run seed`, `npm run dev -w @benchhire/api`.
3. **Company portal.** Signup with admin approval, profile with completeness meter, developers with private contact details and resumes, PEID fetch and create, bulk upload from CSV/XLSX, slots and Razorpay checkout, Billing tab with invoices, refunds and ledger. Run: log in as priya@nimbus.example.com.
4. **Search engine.** Text and JD search with synonym dictionary, match percent, company-strength ranking, best 2 / top 5 / top 20 blocks, Postgres full-text fallback. Run: search "Hire Angular developer 4 years" on the homepage or upload a JD.
5. **Website.** 19 homepage sections, header and premium footer, search results, company directory and pages, developer profiles behind login, one landing page per technology with 600+ words and live developers, experience-level pages, pricing, for-companies, how it works, about, contact, legal pages, grey skeleton loaders. Run: `npm run dev -w @benchhire/web`.
6. **Client area.** Signup, full profiles, free shortlist, saved searches and past JDs, chat from any profile, interview scheduling card, reviews only after a real chat, hire charge behind the admin flag (off). Run: log in as rahul@client.example.com.
7. **Chat and email.** Socket.io chat with history, unread, typing and seen; Nodemailer emails from editable templates with per-thread throttling; all contact details masked. Run: open a chat in two browsers as client and company.
8. **Admin panel.** Dashboard, companies, developers, clients, reviews, reported chats, skills and synonyms with landing copy, website content, contact messages, SEO, email templates, plans and payments, settings, admin users and permissions. Run: log in as admin@example.com at http://admin.localhost:3000.
9. **SEO, tests, security, deployment.** Unique titles, canonicals, Open Graph, JSON-LD, sitemap, robots; 16 API tests and 20 Playwright end-to-end tests with mobile screenshots; helmet security headers, rate limits, signed webhooks, file-type sniffing; CI/CD workflow, Nginx, PM2 and Docker files. Run: `npm test`, `npx playwright test`.

10. **Platform v2.** Blog (admin editor, scheduling, categories, RSS, sitemap, share buttons) with read analytics (views, unique readers, read time, scroll depth, source, device, city, 7/30/90-day graph, top posts, CSV; no cookies, daily salted visitor hash). Developer availability calendar, verified badge with skill test, offer flow in chat, rate card and budget/availability filters. Clients: requirements with company proposals, compare 2 to 4 developers, saved-search alerts. Companies: analytics, featured listing (Razorpay), team members. Platform: WhatsApp/SMS notifications (logged until keys are set), Google and LinkedIn login, admin reports CSV. Run: `npm run seed:reset -w @benchhire/api`, then see /blog and /admin/blog/analytics.

New environment variables (all optional): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `OAUTH_REDIRECT_BASE`, `MSG91_AUTH_KEY`, `MSG91_WHATSAPP_NUMBER`, `MSG91_SMS_SENDER`, `MSG91_SMS_TEMPLATE_ID`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`, `TWILIO_SMS_FROM`. Without keys the buttons and messages stay in a safe logged mode.

## Assumptions made

- The product is India-first: prices are in INR, dates use en-IN, GST is a single admin-set percentage (default 0) added on top of the per-developer price.
- "One month" of listing is `listingDays` = 30 days from the moment the developer is listed, not a calendar month. Admin can change it.
- A company that already has listed developers and buys more slots pays the price in force at checkout; price changes do not affect slots already bought.
- The 50% refund is computed from the price actually paid for that slot. It is created the first time the job runs after the slot ends and is retried until Razorpay accepts it.
- "Hired" is only the company marking the developer hired on the platform; the client's "Hire now" button exists only when the admin flag for client charges is on.
- A company must be approved before any of its developers appear in search; it can add developers and buy slots while waiting.
- Visitors see the developer's real name (as the brief states) but never the company name; clients see everything except private contact details and resumes.
- Reviews need an approved status from admin before they are public, and a client can review a company only once per company, only after exchanging at least one message with it.
- Chats are visible to admins only when one side reports the thread; everything else stays with the participants.
- Emails are plain text. With no `SMTP_URL`, they are stored in `email_log` with status "logged" so they can be inspected in the admin panel.
- Files go to local disk when `S3_BUCKET` is empty; in production an S3-compatible private bucket should be set.
- PEID: the mock adapter returns two sample profiles and creates PEIDs with a `PEID-` prefix. The real adapter expects JSON endpoints `GET /employees/{peid}` and `POST /employees`; adjust `services/peid/http.ts` once the real API documentation is available.
- The `AUTH_RATE_LIMIT` (30 attempts per 15 minutes per IP) applies to login, signup and password reset only.
- Bulk upload accepts CSV or XLSX with the columns of the downloadable template; rows with errors are reported and skipped, valid rows are saved as drafts.
- Image slots are placeholders with the intended file name; the real artwork is produced in Adobe and dropped into `apps/web/public/`.
- Skeleton loaders appear on the homepage for the data-driven sections (numbers, featured developers, top companies, reviews).
- The hire-charge invoice for clients (behind the flag) uses the same invoice numbering as company invoices.
- The whole site is English only (no Hindi or other language option), as requested.
- The login page is indexable on purpose so SEO scores 100 in Lighthouse; signup/dashboard pages stay noindex.
- Page speed: Lighthouse accessibility, best practices and SEO are 100 on the pages tested; performance is 100 on desktop and 93 to 100 on throttled mobile (the remainder is framework JavaScript under 4x CPU throttling).
