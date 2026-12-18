import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { ADMIN_PERMISSIONS, slugify } from '@benchhire/shared';
import { hashPassword, requireAdmin } from '../lib/auth';
import { one, q } from '../lib/db';
import { badRequest, notFound } from '../lib/errors';
import { DEFAULT_BILLING, getBilling, getInvoiceSettings, putSetting } from '../lib/settings';
import { GST_STATES, gstinStateCode, normalizeGstin } from '@benchhire/shared';
import { loadInvoice, sendPdf } from '../services/invoice';
import { DEFAULT_LOGO_WALL_HEADING, logoWallHeading, serializeLogo } from '../services/homepage-logos';
import { sendLater } from '../lib/email';
import { config } from '../config';
import { CONTENT_DEFAULTS, DEFAULT_SITE, getContent, getSiteSettings, putContent } from '../services/content';
import { DEFAULT_EMAIL_TEMPLATES } from '../services/content-defaults';
import { recomputeCompany } from '../services/company';
import { recomputeReviewTotals, serializeSource } from '../services/review-sources';
import { invalidateSkills } from '../services/skills';
import { refreshSearchVector, devForOwner } from '../services/developers';
import { executeRefund, processDueSlots } from '../services/billing';
import { shapeMessage } from '../services/chat';
import { blogAdminRouter } from './blog-admin';
import { deleteFile, getFile, MIME, newKey, putFile, sendVideo, sniff } from '../lib/storage';
import { adminReplacements } from '../services/guarantee';
import { DEFAULT_NOTIFICATIONS, getNotificationSettings, notifyProvider } from '../services/notify';
import { rangeFromQuery, toCsv } from '../services/blog';
import { notifyCompany } from '../services/notifications';
import { siteAnalytics } from '../services/site-analytics';
import { getForAdmin, listForAdmin, replyAsAdmin, setStatus as setSupportStatus } from '../services/support';

export const adminRouter = Router();
adminRouter.use(requireAdmin());
adminRouter.use('/blog', blogAdminRouter);

const pageOf = (req: any) => ({ page: Math.max(1, Number(req.query.page) || 1), size: Math.min(100, Number(req.query.size) || 25) });

/* ---------------- Dashboard ---------------- */

adminRouter.get('/dashboard', async (_req, res) => {
  const counts = await one(
    `SELECT (SELECT COUNT(*) FROM companies) AS companies,
            (SELECT COUNT(*) FROM companies WHERE status='pending') AS pending_companies,
            (SELECT COUNT(*) FROM developers WHERE status<>'removed') AS developers,
            (SELECT COUNT(*) FROM developers WHERE status='listed') AS listed_developers,
            (SELECT COUNT(*) FROM users WHERE role='client') AS clients,
            (SELECT COUNT(*) FROM threads) AS chats,
            (SELECT COUNT(*) FROM search_log) AS searches,
            (SELECT COUNT(*) FROM search_log WHERE created_at > now() - interval '7 days') AS searches_7d,
            (SELECT COUNT(*) FROM reviews WHERE status='pending' OR (removal_requested_at IS NOT NULL AND status='approved')) AS pending_reviews,
            (SELECT COUNT(*) FROM company_review_sources WHERE status='pending') AS pending_review_sources,
            (SELECT COUNT(*) FROM threads WHERE reported) AS reported_chats,
            (SELECT COUNT(*) FROM chat_flags WHERE status='open') AS open_chat_alerts,
            (SELECT COUNT(*) FROM support_conversations c WHERE c.status='open' AND EXISTS (SELECT 1 FROM support_messages m WHERE m.conversation_id=c.id AND m.sender='user' AND m.created_at > COALESCE(c.admin_last_read_at, 'epoch'))) AS support_unread,
            (SELECT COALESCE(SUM(amount_paise),0) FROM ledger_entries WHERE kind='payment') AS revenue_paise,
            (SELECT COALESCE(SUM(-amount_paise),0) FROM ledger_entries WHERE kind='refund') AS refunded_paise,
            (SELECT COUNT(*) FROM refunds WHERE status='failed') AS failed_refunds,
            (SELECT COUNT(*) FROM companies WHERE verification_status='submitted') AS pending_verifications,
            (SELECT COUNT(*) FROM developers WHERE verify_status='submitted' AND status<>'removed') AS pending_dev_verifications,
            (SELECT COUNT(*) FROM replacement_requests WHERE status='open') AS open_replacements,
            (SELECT COUNT(*) FROM screenings WHERE status='paid') AS pending_screenings,
            (SELECT COUNT(*) FROM blog_posts WHERE status='published') AS blog_posts,
            (SELECT COUNT(*) FROM blog_views WHERE created_at > now() - interval '7 days') AS blog_views_7d,
            (SELECT COUNT(*) FROM requirements WHERE status='open') AS open_requirements,
            (SELECT COUNT(*) FROM requirement_leads WHERE status='new') AS new_leads,
            (SELECT COUNT(*) FROM offers WHERE status='accepted') AS offers_accepted`,
  );
  const recent = await q(`SELECT u.id, u.name, u.email, u.role, u.created_at, c.name AS company_name, c.status AS company_status FROM users u LEFT JOIN companies c ON c.owner_user_id=u.id WHERE u.role<>'admin' ORDER BY u.created_at DESC LIMIT 10`);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(counts ?? {})) out[k] = Number(v);
  res.json({ counts: out, recentSignups: recent.map((r) => ({ id: r.id, name: r.name, email: r.email, role: r.role, createdAt: r.created_at, companyName: r.company_name, companyStatus: r.company_status })) });
});

/** Chart data for the dashboard: last 30 days by day, last 12 months by month. */
adminRouter.get('/dashboard/charts', async (_req, res) => {
  const days = `(SELECT generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - 29, (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day')::date AS d) days`;
  const dayOf = (col: string) => `(${col} AT TIME ZONE 'Asia/Kolkata')::date`;
  const [signups, searches, money, companyStatus, devStatus, topSearches, growth, recentPayments, todo] = await Promise.all([
    q(`SELECT d AS day,
              (SELECT COUNT(*) FROM companies WHERE ${dayOf('created_at')}=d) AS companies,
              (SELECT COUNT(*) FROM developers WHERE ${dayOf('created_at')}=d) AS developers,
              (SELECT COUNT(*) FROM users WHERE role='client' AND ${dayOf('created_at')}=d) AS clients
         FROM ${days} ORDER BY d`),
    q(`SELECT d AS day, (SELECT COUNT(*) FROM search_log WHERE ${dayOf('created_at')}=d) AS searches FROM ${days} ORDER BY d`),
    q(`SELECT m AS month,
              (SELECT COALESCE(SUM(amount_paise),0) FROM ledger_entries WHERE kind='payment' AND date_trunc('month', created_at AT TIME ZONE 'Asia/Kolkata')=m) AS payments,
              (SELECT COALESCE(SUM(-amount_paise),0) FROM ledger_entries WHERE kind='refund' AND date_trunc('month', created_at AT TIME ZONE 'Asia/Kolkata')=m) AS refunds
         FROM generate_series(date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata') - interval '11 months', date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata'), interval '1 month') AS m ORDER BY m`),
    q(`SELECT status, COUNT(*) AS n FROM companies GROUP BY status`),
    q(`SELECT status, COUNT(*) AS n FROM developers WHERE status<>'removed' GROUP BY status`),
    q(`SELECT lower(trim(query)) AS query, COUNT(*) AS n FROM search_log WHERE created_at > now() - interval '30 days' AND trim(coalesce(query,''))<>'' GROUP BY 1 ORDER BY n DESC, 1 LIMIT 8`),
    one(`SELECT
        (SELECT COUNT(*) FROM companies WHERE created_at > now() - interval '30 days') AS companies_30, (SELECT COUNT(*) FROM companies WHERE created_at BETWEEN now() - interval '60 days' AND now() - interval '30 days') AS companies_prev,
        (SELECT COUNT(*) FROM developers WHERE created_at > now() - interval '30 days') AS developers_30, (SELECT COUNT(*) FROM developers WHERE created_at BETWEEN now() - interval '60 days' AND now() - interval '30 days') AS developers_prev,
        (SELECT COUNT(*) FROM users WHERE role='client' AND created_at > now() - interval '30 days') AS clients_30, (SELECT COUNT(*) FROM users WHERE role='client' AND created_at BETWEEN now() - interval '60 days' AND now() - interval '30 days') AS clients_prev,
        (SELECT COUNT(*) FROM threads WHERE created_at > now() - interval '30 days') AS chats_30, (SELECT COUNT(*) FROM threads WHERE created_at BETWEEN now() - interval '60 days' AND now() - interval '30 days') AS chats_prev,
        (SELECT COUNT(*) FROM search_log WHERE created_at > now() - interval '30 days') AS searches_30, (SELECT COUNT(*) FROM search_log WHERE created_at BETWEEN now() - interval '60 days' AND now() - interval '30 days') AS searches_prev,
        (SELECT COALESCE(SUM(amount_paise),0) FROM ledger_entries WHERE kind='payment' AND created_at > now() - interval '30 days') AS revenue_30, (SELECT COALESCE(SUM(amount_paise),0) FROM ledger_entries WHERE kind='payment' AND created_at BETWEEN now() - interval '60 days' AND now() - interval '30 days') AS revenue_prev`),
    q(`SELECT o.id, o.amount_paise, o.slots, o.status, COALESCE(o.paid_at, o.created_at) AS at, c.id AS company_id, c.name AS company_name FROM orders o JOIN companies c ON c.id=o.company_id ORDER BY COALESCE(o.paid_at, o.created_at) DESC LIMIT 6`),
    q(`(SELECT 'company' AS kind, id::text AS id, name AS title, created_at AS at FROM companies WHERE status='pending' ORDER BY created_at LIMIT 5)
       UNION ALL (SELECT 'verification', id::text, name, created_at FROM companies WHERE verification_status='submitted' ORDER BY created_at LIMIT 5)
       UNION ALL (SELECT 'review_site', s.id::text, c.name || ' · ' || s.platform, s.submitted_at FROM company_review_sources s JOIN companies c ON c.id=s.company_id WHERE s.status='pending' ORDER BY s.submitted_at LIMIT 5)
       UNION ALL (SELECT 'review', r.id::text, c.name || ' · ' || r.rating || '★', r.created_at FROM reviews r JOIN companies c ON c.id=r.company_id WHERE r.status='pending' ORDER BY r.created_at LIMIT 5)
       UNION ALL (SELECT 'refund', id::text, 'Refund ' || id::text, created_at FROM refunds WHERE status='failed' ORDER BY created_at LIMIT 5)`),
  ]);
  const n = (v: unknown) => Number(v ?? 0);
  const iso = (d: any) => (d instanceof Date ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : String(d).slice(0, 10));
  const g = growth ?? {};
  const pair = (k: string) => ({ last30: n(g[`${k}_30`]), prev30: n(g[`${k}_prev`]) });
  res.json({
    signups: signups.map((r) => ({ day: iso(r.day), companies: n(r.companies), developers: n(r.developers), clients: n(r.clients) })),
    searches: searches.map((r) => ({ day: iso(r.day), searches: n(r.searches) })),
    money: money.map((r) => ({ month: iso(r.month).slice(0, 7), payments: n(r.payments), refunds: n(r.refunds) })),
    companyStatus: Object.fromEntries(companyStatus.map((r) => [r.status, n(r.n)])),
    developerStatus: Object.fromEntries(devStatus.map((r) => [r.status, n(r.n)])),
    topSearches: topSearches.map((r) => ({ query: r.query, count: n(r.n) })),
    growth: { companies: pair('companies'), developers: pair('developers'), clients: pair('clients'), chats: pair('chats'), searches: pair('searches'), revenue: pair('revenue') },
    recentPayments: recentPayments.map((r) => ({ id: r.id, amountPaise: n(r.amount_paise), slots: n(r.slots), status: r.status, at: r.at, companyId: r.company_id, companyName: r.company_name })),
    todo: todo.map((r) => ({ kind: r.kind, id: r.id, title: r.title, at: r.at })),
  });
});

/* ---------------- Companies ---------------- */

adminRouter.get('/companies', requireAdmin('companies'), async (req, res) => {
  const { page, size } = pageOf(req);
  const status = typeof req.query.status === 'string' ? req.query.status : null;
  const search = typeof req.query.q === 'string' ? `%${req.query.q}%` : null;
  const params: unknown[] = [];
  const where: string[] = [];
  if (status) { params.push(status); where.push(`c.status=$${params.length}`); }
  if (search) { params.push(search); where.push(`(c.name ILIKE $${params.length} OR c.work_email ILIKE $${params.length})`); }
  if (req.query.homepage === '1') where.push('c.on_homepage');
  const rows = await q(
    `SELECT c.*, u.email AS owner_email, (SELECT COUNT(*) FROM developers d WHERE d.company_id=c.id AND d.status<>'removed') AS developer_count, COUNT(*) OVER() AS total
       FROM companies c JOIN users u ON u.id=c.owner_user_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY (c.status='pending') DESC, c.created_at DESC LIMIT ${size} OFFSET ${(page - 1) * size}`,
    params,
  );
  const picked = await one<{ n: string }>('SELECT COUNT(*) AS n FROM companies WHERE on_homepage');
  res.json({ total: Number(rows[0]?.total ?? 0), onHomepage: Number(picked?.n ?? 0), homepageMax: HOMEPAGE_MAX, companies: rows.map(adminCompany) });
});

const HOMEPAGE_MAX = 16;

/** Tick or untick a company for the homepage logo strip. */
adminRouter.post('/companies/:id/homepage', requireAdmin('companies'), async (req, res) => {
  const { on } = z.object({ on: z.boolean() }).parse(req.body);
  const c = await one('SELECT id, logo_key, status, on_homepage FROM companies WHERE id=$1', [req.params.id]);
  if (!c) throw notFound();
  if (on && !c.on_homepage) {
    if (!c.logo_key) throw badRequest('This company has no logo yet. Upload a logo first.');
    if (c.status !== 'approved') throw badRequest('Only approved companies can be shown on the homepage.');
    const n = await one<{ n: string }>('SELECT COUNT(*) AS n FROM companies WHERE on_homepage');
    if (Number(n?.n ?? 0) >= HOMEPAGE_MAX) throw badRequest(`The homepage shows ${HOMEPAGE_MAX} companies. Untick one first.`);
  }
  await q('UPDATE companies SET on_homepage=$2 WHERE id=$1', [c.id, on]);
  res.json({ ok: true });
});

function adminCompany(c: any) {
  return {
    id: c.id, name: c.name, slug: c.slug, contactPerson: c.contact_person, workEmail: c.work_email, linkedinUrl: c.linkedin_url, website: c.website, location: c.location,
    teamSize: c.team_size, technologies: c.technologies, yearsInBusiness: c.years_in_business, foundedYear: c.founded_year ?? null, about: c.about, status: c.status, verified: c.verified, completeness: c.completeness,
    ratingAvg: Number(c.rating_avg), reviewCount: c.review_count, strength: Number(c.strength), developerCount: Number(c.developer_count ?? 0), createdAt: c.created_at, approvedAt: c.approved_at, ownerEmail: c.owner_email,
    verification: { status: c.verification_status, docName: c.verification_doc_name, note: c.verification_note, submittedAt: c.verification_submitted_at, hasDoc: !!c.verification_doc_key, gstNumber: c.gst_number ?? null, cinNumber: c.cin_number ?? null, verifiedAt: c.verified_at ?? null },
    featuredUntil: c.featured_until, onHomepage: !!c.on_homepage, hasLogo: !!c.logo_key,
  };
}

adminRouter.get('/companies/:id', requireAdmin('companies'), async (req, res) => {
  const c = await one(`SELECT c.*, u.email AS owner_email FROM companies c JOIN users u ON u.id=c.owner_user_id WHERE c.id=$1`, [req.params.id]);
  if (!c) throw notFound();
  const [devs, slots, payments] = await Promise.all([
    q(`SELECT d.*, s.starts_at AS slot_starts_at, s.ends_at AS slot_ends_at FROM developers d LEFT JOIN slots s ON s.developer_id=d.id AND s.status='active' WHERE d.company_id=$1 AND d.status<>'removed' ORDER BY d.updated_at DESC`, [c.id]),
    one(`SELECT COUNT(*) FILTER (WHERE status='available') AS available, COUNT(*) FILTER (WHERE status='active') AS active, COUNT(*) AS total FROM slots WHERE company_id=$1`, [c.id]),
    q(`SELECT o.id, o.slots, o.amount_paise, o.status, o.paid_at, o.created_at, i.number AS invoice_number FROM orders o LEFT JOIN invoices i ON i.order_id=o.id WHERE o.company_id=$1 ORDER BY o.created_at DESC LIMIT 50`, [c.id]),
  ]);
  const [sources, reviews, chats, activity, owner] = await Promise.all([
    q(`SELECT * FROM company_review_sources WHERE company_id=$1 ORDER BY platform`, [c.id]),
    q(`SELECT r.id, r.rating, r.title, r.status, r.created_at, u.name AS client_name FROM reviews r JOIN users u ON u.id=r.client_user_id WHERE r.company_id=$1 ORDER BY r.created_at DESC LIMIT 20`, [c.id]),
    q(`SELECT t.id, t.status, t.reported, t.created_at, t.last_message_at, t.client_messages, t.company_messages, u.name AS client_name, d.name AS developer_name
         FROM threads t JOIN users u ON u.id=t.client_user_id LEFT JOIN developers d ON d.id=t.developer_id WHERE t.company_id=$1 ORDER BY COALESCE(t.last_message_at, t.created_at) DESC LIMIT 20`, [c.id]),
    one(`SELECT COUNT(*) FILTER (WHERE kind='search_appearance') AS appearances, COUNT(*) FILTER (WHERE kind='search_appearance' AND created_at > now() - interval '30 days') AS appearances_30,
            (SELECT COUNT(*) FROM threads WHERE company_id=$1) AS chats, (SELECT COUNT(*) FROM detail_requests WHERE company_id=$1) AS detail_requests,
            (SELECT COUNT(*) FROM shortlists s JOIN developers d ON d.id=s.developer_id WHERE d.company_id=$1) AS shortlisted
       FROM company_events WHERE company_id=$1`, [c.id]),
    one(`SELECT last_login_at, created_at, status FROM users WHERE id=$1`, [c.owner_user_id]),
  ]);
  res.json({
    owner: { lastLoginAt: owner?.last_login_at ?? null, status: owner?.status ?? null },
    activity: { appearances: Number(activity?.appearances ?? 0), appearances30: Number(activity?.appearances_30 ?? 0), chats: Number(activity?.chats ?? 0), detailRequests: Number(activity?.detail_requests ?? 0), shortlisted: Number(activity?.shortlisted ?? 0) },
    reviewSources: sources.map(serializeSource),
    reviews: reviews.map((r) => ({ id: r.id, rating: r.rating, title: r.title, status: r.status, createdAt: r.created_at, clientName: r.client_name })),
    chats: chats.map((t) => ({ id: t.id, status: t.status, reported: t.reported, createdAt: t.created_at, lastMessageAt: t.last_message_at, messages: Number(t.client_messages ?? 0) + Number(t.company_messages ?? 0), clientName: t.client_name, developerName: t.developer_name })),
    company: adminCompany(c), developers: devs.map(devForOwner), slots: { available: Number(slots?.available ?? 0), active: Number(slots?.active ?? 0), total: Number(slots?.total ?? 0) }, payments: payments.map((p) => ({ id: p.id, slots: p.slots, amountPaise: p.amount_paise, status: p.status, paidAt: p.paid_at, createdAt: p.created_at, invoiceNumber: p.invoice_number })) });
});

adminRouter.post('/companies/:id/status', requireAdmin('companies'), async (req, res) => {
  const b = z.object({ status: z.enum(['approved', 'rejected', 'suspended', 'pending']), reason: z.string().trim().max(1000).optional() }).parse(req.body);
  const c = await one(`UPDATE companies SET status=$2, approved_at = CASE WHEN $2='approved' THEN COALESCE(approved_at, now()) ELSE approved_at END WHERE id=$1 RETURNING *`, [req.params.id, b.status]);
  if (!c) throw notFound();
  const owner = await one('SELECT name, email FROM users WHERE id=$1', [c.owner_user_id]);
  if (owner && b.status === 'approved') sendLater('company_approved', owner.email, { name: owner.name, companyName: c.name });
  if (owner && b.status === 'rejected') sendLater('company_rejected', owner.email, { name: owner.name, companyName: c.name, reason: b.reason ?? '' });
  res.json({ company: adminCompany(c) });
});

adminRouter.post('/companies/:id/verified', requireAdmin('companies'), async (req, res) => {
  const { verified, note } = z.object({ verified: z.boolean(), note: z.string().trim().max(500).optional() }).parse(req.body);
  const c = await one(`UPDATE companies SET verified=$2, verified_at = CASE WHEN $2 THEN COALESCE(CASE WHEN verified THEN verified_at END, now()) ELSE NULL END, verification_status = CASE WHEN $2 THEN 'verified' WHEN verification_status='submitted' THEN 'rejected' ELSE verification_status END, verification_note = COALESCE($3, verification_note) WHERE id=$1 RETURNING *`, [req.params.id, verified, note ?? null]);
  if (!c) throw notFound();
  const owner = await one('SELECT name, email FROM users WHERE id=$1', [c.owner_user_id]);
  if (owner && verified) sendLater('company_verified', owner.email, { name: owner.name, companyName: c.name });
  res.json({ company: adminCompany(c) });
});

adminRouter.get('/companies/:id/verification-doc', requireAdmin('companies'), async (req, res) => {
  const c = await one('SELECT verification_doc_key, verification_doc_name FROM companies WHERE id=$1', [req.params.id]);
  if (!c?.verification_doc_key) throw notFound('No document uploaded.');
  const f = await getFile(c.verification_doc_key);
  const ext = c.verification_doc_key.slice(c.verification_doc_key.lastIndexOf('.'));
  res.setHeader('content-type', MIME[ext] ?? 'application/octet-stream');
  res.setHeader('content-disposition', `inline; filename="${String(c.verification_doc_name ?? 'document').replace(/[^\w .-]/g, '_')}"`);
  res.send(f.body);
});

adminRouter.get('/verifications', requireAdmin('companies'), async (_req, res) => {
  const rows = await q(`SELECT c.*, u.email AS owner_email FROM companies c JOIN users u ON u.id=c.owner_user_id WHERE c.verification_status IN ('submitted','rejected') OR c.verified ORDER BY (c.verification_status='submitted') DESC, c.verification_submitted_at DESC NULLS LAST LIMIT 200`);
  res.json({ companies: rows.map(adminCompany) });
});

adminRouter.post('/companies/:id/featured', requireAdmin('companies'), async (req, res) => {
  const { days } = z.object({ days: z.number().int().min(0).max(365) }).parse(req.body);
  const c = await one(`UPDATE companies SET featured_until = CASE WHEN $2 = 0 THEN NULL ELSE now() + make_interval(days => $2) END WHERE id=$1 RETURNING *`, [req.params.id, days]);
  if (!c) throw notFound();
  res.json({ company: adminCompany(c) });
});

adminRouter.post('/developers/:id/verified', requireAdmin('developers'), async (req, res) => {
  const { verified, note } = z.object({ verified: z.boolean(), note: z.string().trim().max(500).optional() }).parse(req.body);
  if (!verified && note !== undefined && note.length < 3) throw badRequest('Tell the company briefly why it was not accepted.');
  const d = await one(
    `UPDATE developers SET verified=$2,
            verify_status = CASE WHEN $2 THEN 'verified' WHEN verify_status='submitted' THEN 'rejected' ELSE 'none' END,
            verified_at = CASE WHEN $2 THEN now() ELSE NULL END,
            verify_admin_note = CASE WHEN $2 THEN NULL ELSE $3 END, updated_at=now()
      WHERE id=$1 RETURNING id, name, company_id, verify_status`,
    [req.params.id, verified, note ?? null],
  );
  if (!d) throw notFound();
  const owner = await one('SELECT u.name, u.email FROM companies c JOIN users u ON u.id=c.owner_user_id WHERE c.id=$1', [d.company_id]);
  if (owner && verified) sendLater('developer_verified', owner.email, { name: owner.name, developerName: d.name });
  if (owner && d.verify_status === 'rejected') sendLater('developer_verification_rejected', owner.email, { name: owner.name, developerName: d.name, reason: note || 'The ID or skill test could not be checked.', developerUrl: `${config.publicSiteUrl}/company/developers/${d.id}` });
  res.json({ ok: true });
});

/** Developers sent for the Verified badge (ID + skill test), waiting first. */
adminRouter.get('/developer-verifications', requireAdmin('developers'), async (_req, res) => {
  const rows = await q(
    `SELECT d.*, c.name AS company_name FROM developers d JOIN companies c ON c.id=d.company_id
      WHERE (d.verify_status IN ('submitted','rejected','verified') OR d.verified) AND d.status<>'removed'
      ORDER BY (d.verify_status='submitted') DESC, d.verify_submitted_at DESC NULLS LAST LIMIT 300`,
  );
  res.json({
    developers: rows.map((d) => ({
      id: d.id, name: d.name, roleTitle: d.role_title, companyId: d.company_id, companyName: d.company_name,
      status: d.verified ? 'verified' : d.verify_status === 'verified' ? 'none' : d.verify_status, idName: d.verify_id_name, hasId: !!d.verify_id_key, note: d.verify_note, adminNote: d.verify_admin_note,
      submittedAt: d.verify_submitted_at, verifiedAt: d.verified_at,
      skillTest: d.skill_test_url ? { url: d.skill_test_url, note: d.skill_test_note } : null,
      introVideo: d.intro_video_url ? { kind: 'link', url: d.intro_video_url } : d.intro_video_key ? { kind: 'file', url: `/api/admin/developers/${d.id}/intro-video` } : null,
    })),
  });
});

/** The developer's ID document. Admins only; never shown to clients. */
adminRouter.get('/developers/:id/verification-id', requireAdmin('developers'), async (req, res) => {
  const d = await one('SELECT verify_id_key, name FROM developers WHERE id=$1', [req.params.id]);
  if (!d?.verify_id_key) throw notFound('No ID uploaded.');
  const f = await getFile(d.verify_id_key);
  const ext = d.verify_id_key.slice(d.verify_id_key.lastIndexOf('.'));
  res.setHeader('content-type', MIME[ext] ?? 'application/octet-stream');
  res.setHeader('content-disposition', `inline; filename="${String(d.name).replace(/[^\w .-]/g, '_')}-id${ext}"`);
  res.setHeader('cache-control', 'private, no-store');
  res.send(f.body);
});

adminRouter.get('/developers/:id/intro-video', requireAdmin('developers'), async (req, res) => {
  const d = await one('SELECT intro_video_key FROM developers WHERE id=$1', [req.params.id]);
  if (!d?.intro_video_key) throw notFound('No video uploaded.');
  const f = await getFile(d.intro_video_key);
  sendVideo(req, res, f.body, d.intro_video_key.slice(d.intro_video_key.lastIndexOf('.')));
});

/** 48-hour replacement guarantee claims. */
adminRouter.get('/replacements', requireAdmin('clients'), async (_req, res) => {
  res.json({ claims: await adminReplacements() });
});

/* ---------------- Outside review sites ---------------- */

adminRouter.get('/review-sources', requireAdmin('reviews'), async (req, res) => {
  const status = z.enum(['pending', 'verified', 'rejected', 'all']).catch('pending').parse(req.query.status);
  const rows = await q(
    `SELECT s.*, c.name AS company_name, c.slug AS company_slug, c.website AS company_website FROM company_review_sources s JOIN companies c ON c.id=s.company_id
      ${status === 'all' ? '' : 'WHERE s.status=$1'} ORDER BY s.submitted_at DESC LIMIT 300`,
    status === 'all' ? [] : [status],
  );
  res.json({ sources: rows.map((r) => ({ ...serializeSource(r), companyId: r.company_id, companyName: r.company_name, companySlug: r.company_slug, companyWebsite: r.company_website })) });
});

adminRouter.post('/review-sources/:id/status', requireAdmin('reviews'), async (req, res) => {
  const b = z.object({ status: z.enum(['verified', 'rejected']), note: z.string().trim().max(500).optional() }).parse(req.body);
  const row = await one(
    `UPDATE company_review_sources SET status=$2, admin_note=$3, verified_at=CASE WHEN $2='verified' THEN now() ELSE NULL END, verified_by=$4 WHERE id=$1 RETURNING *`,
    [req.params.id, b.status, b.note || null, req.user!.id],
  );
  if (!row) throw notFound();
  await recomputeReviewTotals(row.company_id);
  res.json({ source: serializeSource(row) });
});

/* ---------------- Developers ---------------- */

adminRouter.get('/developers', requireAdmin('developers'), async (req, res) => {
  const { page, size } = pageOf(req);
  const search = typeof req.query.q === 'string' ? `%${req.query.q}%` : null;
  const dupes = req.query.duplicates === '1';
  const params: unknown[] = [];
  let where = `d.status<>'removed'`;
  if (typeof req.query.status === 'string' && ['listed', 'hidden', 'draft', 'hired'].includes(req.query.status)) { params.push(req.query.status); where += ` AND d.status=$${params.length}`; }
  if (search) { params.push(search); where += ` AND (d.name ILIKE $${params.length} OR d.peid ILIKE $${params.length} OR d.platform_id ILIKE $${params.length} OR d.email ILIKE $${params.length} OR c.name ILIKE $${params.length})`; }
  if (dupes) where += ` AND (d.email IN (SELECT email FROM developers WHERE email IS NOT NULL AND status<>'removed' GROUP BY email HAVING COUNT(*)>1) OR lower(d.name) IN (SELECT lower(name) FROM developers WHERE status<>'removed' GROUP BY lower(name) HAVING COUNT(*)>1))`;
  const rows = await q(
    `SELECT d.*, c.name AS company_name, c.slug AS company_slug, s.starts_at AS slot_starts_at, s.ends_at AS slot_ends_at, COUNT(*) OVER() AS total
       FROM developers d JOIN companies c ON c.id=d.company_id LEFT JOIN slots s ON s.developer_id=d.id AND s.status='active'
      WHERE ${where} ORDER BY d.updated_at DESC LIMIT ${size} OFFSET ${(page - 1) * size}`,
    params,
  );
  res.json({ total: Number(rows[0]?.total ?? 0), developers: rows.map((d) => ({ ...devForOwner(d), companyName: d.company_name, companySlug: d.company_slug, companyId: d.company_id })) });
});

adminRouter.get('/developers/:id', requireAdmin('developers'), async (req, res) => {
  const id = String(req.params.id);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
  const d = await one(
    `SELECT d.*, c.name AS company_name, c.id AS company_id, c.slug AS company_slug, c.status AS company_status, s.starts_at AS slot_starts_at, s.ends_at AS slot_ends_at
       FROM developers d JOIN companies c ON c.id=d.company_id LEFT JOIN slots s ON s.developer_id=d.id AND s.status='active' WHERE d.id=$1`, [id]);
  if (!d) throw notFound();
  const [stats, chats, requests] = await Promise.all([
    one(`SELECT (SELECT COUNT(*) FROM threads WHERE developer_id=$1) AS chats, (SELECT COUNT(*) FROM shortlists WHERE developer_id=$1) AS shortlisted,
                (SELECT COUNT(*) FROM detail_requests WHERE developer_id=$1) AS detail_requests, (SELECT COUNT(*) FROM offers o JOIN threads t ON t.id=o.thread_id WHERE t.developer_id=$1) AS offers`, [id]).catch(() => one(`SELECT (SELECT COUNT(*) FROM threads WHERE developer_id=$1) AS chats, (SELECT COUNT(*) FROM shortlists WHERE developer_id=$1) AS shortlisted, (SELECT COUNT(*) FROM detail_requests WHERE developer_id=$1) AS detail_requests, 0 AS offers`, [id])),
    q(`SELECT t.id, t.status, t.reported, t.created_at, t.last_message_at, t.client_messages, t.company_messages, u.name AS client_name FROM threads t JOIN users u ON u.id=t.client_user_id WHERE t.developer_id=$1 ORDER BY COALESCE(t.last_message_at, t.created_at) DESC LIMIT 20`, [id]),
    q(`SELECT r.id, r.status, r.created_at, r.decided_at, u.name AS client_name FROM detail_requests r JOIN users u ON u.id=r.client_user_id WHERE r.developer_id=$1 ORDER BY r.created_at DESC LIMIT 20`, [id]),
  ]);
  res.json({
    developer: { ...devForOwner(d), introVideo: d.intro_video_url ? { kind: 'link', url: d.intro_video_url } : d.intro_video_key ? { kind: 'file', url: `/api/admin/developers/${d.id}/intro-video` } : null, companyId: d.company_id, companyName: d.company_name, companySlug: d.company_slug, companyStatus: d.company_status, engagement: d.engagement },
    stats: { chats: Number(stats?.chats ?? 0), shortlisted: Number(stats?.shortlisted ?? 0), detailRequests: Number(stats?.detail_requests ?? 0), offers: Number(stats?.offers ?? 0) },
    chats: chats.map((t) => ({ id: t.id, status: t.status, reported: t.reported, createdAt: t.created_at, lastMessageAt: t.last_message_at, messages: Number(t.client_messages ?? 0) + Number(t.company_messages ?? 0), clientName: t.client_name })),
    detailRequests: requests.map((r) => ({ id: r.id, status: r.status, createdAt: r.created_at, decidedAt: r.decided_at, clientName: r.client_name })),
  });
});

adminRouter.post('/developers/:id/status', requireAdmin('developers'), async (req, res) => {
  const { status } = z.object({ status: z.enum(['hidden', 'removed', 'listed']) }).parse(req.body);
  if (status === 'listed') {
    const active = await one(`SELECT 1 FROM slots WHERE developer_id=$1 AND status='active'`, [req.params.id]);
    if (!active) throw badRequest('This developer has no active slot. The company must list them from its own account.');
  }
  const d = await one(`UPDATE developers SET status=$2, updated_at=now() WHERE id=$1 RETURNING company_id`, [req.params.id, status]);
  if (!d) throw notFound();
  await recomputeCompany(d.company_id);
  res.json({ ok: true });
});

adminRouter.put('/developers/:id', requireAdmin('developers'), async (req, res) => {
  const b = z.object({ name: z.string().trim().min(2).max(100).optional(), roleTitle: z.string().trim().min(2).max(100).optional(), expMonths: z.number().int().min(0).max(600).optional(), peid: z.string().trim().max(40).nullable().optional() }).parse(req.body);
  const sets: string[] = []; const params: unknown[] = [req.params.id];
  if (b.name !== undefined) { params.push(b.name); sets.push(`name=$${params.length}`); }
  if (b.roleTitle !== undefined) { params.push(b.roleTitle); sets.push(`role_title=$${params.length}`); }
  if (b.expMonths !== undefined) { params.push(b.expMonths); sets.push(`exp_months=$${params.length}`); }
  if (b.peid !== undefined) { params.push(b.peid || null); sets.push(`peid=$${params.length}`); }
  if (!sets.length) throw badRequest('Nothing to update.');
  const d = await one(`UPDATE developers SET ${sets.join(', ')}, updated_at=now() WHERE id=$1 RETURNING id, company_id`, params);
  if (!d) throw notFound();
  await refreshSearchVector(d.id);
  await recomputeCompany(d.company_id);
  res.json({ ok: true });
});

/* ---------------- Clients ---------------- */

adminRouter.get('/clients', requireAdmin('clients'), async (req, res) => {
  const { page, size } = pageOf(req);
  const search = typeof req.query.q === 'string' ? `%${req.query.q}%` : null;
  const params: unknown[] = [];
  let where = `u.role='client'`;
  if (req.query.status === 'active' || req.query.status === 'suspended') { params.push(req.query.status); where += ` AND u.status=$${params.length}`; }
  if (search) { params.push(search); where += ` AND (u.name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR cl.company_name ILIKE $${params.length})`; }
  const rows = await q(
    `SELECT u.id, u.name, u.email, u.status, u.created_at, u.last_login_at, cl.company_name,
            (SELECT COUNT(*) FROM threads t WHERE t.client_user_id=u.id) AS threads, (SELECT COUNT(*) FROM shortlists s WHERE s.client_user_id=u.id) AS shortlisted, COUNT(*) OVER() AS total
       FROM users u LEFT JOIN clients cl ON cl.user_id=u.id WHERE ${where} ORDER BY u.created_at DESC LIMIT ${size} OFFSET ${(page - 1) * size}`,
    params,
  );
  res.json({ total: Number(rows[0]?.total ?? 0), clients: rows.map((r) => ({ id: r.id, name: r.name, email: r.email, status: r.status, companyName: r.company_name, createdAt: r.created_at, lastLoginAt: r.last_login_at, threads: Number(r.threads), shortlisted: Number(r.shortlisted) })) });
});

adminRouter.get('/clients/:id', requireAdmin('clients'), async (req, res) => {
  const id = String(req.params.id);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
  const u = await one(`SELECT u.id, u.name, u.email, u.status, u.created_at, u.last_login_at, u.auth_provider, cl.company_name FROM users u LEFT JOIN clients cl ON cl.user_id=u.id WHERE u.id=$1 AND u.role='client'`, [id]);
  if (!u) throw notFound();
  const [chats, shortlist, requirements, reviews, searches] = await Promise.all([
    q(`SELECT t.id, t.status, t.reported, t.created_at, t.last_message_at, t.client_messages, t.company_messages, c.id AS company_id, c.name AS company_name, d.name AS developer_name
         FROM threads t JOIN companies c ON c.id=t.company_id LEFT JOIN developers d ON d.id=t.developer_id WHERE t.client_user_id=$1 ORDER BY COALESCE(t.last_message_at, t.created_at) DESC LIMIT 30`, [id]),
    q(`SELECT d.id, d.name, d.role_title, c.name AS company_name, s.created_at FROM shortlists s JOIN developers d ON d.id=s.developer_id JOIN companies c ON c.id=d.company_id WHERE s.client_user_id=$1 ORDER BY s.created_at DESC LIMIT 30`, [id]),
    q(`SELECT id, title, status, created_at FROM requirements WHERE client_user_id=$1 ORDER BY created_at DESC LIMIT 20`, [id]),
    q(`SELECT r.id, r.rating, r.title, r.status, r.created_at, c.name AS company_name FROM reviews r JOIN companies c ON c.id=r.company_id WHERE r.client_user_id=$1 ORDER BY r.created_at DESC LIMIT 20`, [id]),
    one(`SELECT (SELECT COUNT(*) FROM detail_requests WHERE client_user_id=$1) AS detail_requests, (SELECT COUNT(*) FROM client_hires WHERE client_user_id=$1) AS hires`, [id]).catch(() => ({ detail_requests: 0, hires: 0 })),
  ]);
  res.json({
    client: { id: u.id, name: u.name, email: u.email, status: u.status, companyName: u.company_name, createdAt: u.created_at, lastLoginAt: u.last_login_at, signIn: u.auth_provider ?? 'email' },
    stats: { chats: chats.length, shortlisted: shortlist.length, requirements: requirements.length, reviews: reviews.length, detailRequests: Number(searches?.detail_requests ?? 0), hires: Number(searches?.hires ?? 0) },
    chats: chats.map((t) => ({ id: t.id, status: t.status, reported: t.reported, createdAt: t.created_at, lastMessageAt: t.last_message_at, messages: Number(t.client_messages ?? 0) + Number(t.company_messages ?? 0), companyId: t.company_id, companyName: t.company_name, developerName: t.developer_name })),
    shortlist: shortlist.map((d) => ({ id: d.id, name: d.name, roleTitle: d.role_title, companyName: d.company_name, createdAt: d.created_at })),
    requirements: requirements.map((r) => ({ id: r.id, title: r.title, status: r.status, createdAt: r.created_at })),
    reviews: reviews.map((r) => ({ id: r.id, rating: r.rating, title: r.title, status: r.status, createdAt: r.created_at, companyName: r.company_name })),
  });
});

adminRouter.post('/clients/:id/status', requireAdmin('clients'), async (req, res) => {
  const { status } = z.object({ status: z.enum(['active', 'suspended']) }).parse(req.body);
  const r = await one(`UPDATE users SET status=$2 WHERE id=$1 AND role='client' RETURNING id`, [req.params.id, status]);
  if (!r) throw notFound();
  res.json({ ok: true });
});

adminRouter.delete('/clients/:id', requireAdmin('clients'), async (req, res) => {
  const r = await one(`DELETE FROM users WHERE id=$1 AND role='client' RETURNING id`, [req.params.id]);
  if (!r) throw notFound();
  res.json({ ok: true });
});

/* ---------------- Reviews ---------------- */

adminRouter.get('/reviews', requireAdmin('reviews'), async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : null;
  const params: unknown[] = [];
  let where = '1=1';
  if (status === 'removal') where = `r.removal_requested_at IS NOT NULL AND r.status='approved'`;
  else if (status === 'reported') where = `EXISTS (SELECT 1 FROM review_reports rr WHERE rr.review_id=r.id AND NOT rr.resolved)`;
  else if (status) { params.push(status); where = `r.status=$1`; }
  const rows = await q(
    `SELECT r.*, c.name AS company_name, u.name AS client_name, u.email AS client_email,
            (SELECT json_agg(json_build_object('id', rr.id, 'reason', rr.reason, 'resolved', rr.resolved, 'createdAt', rr.created_at)) FROM review_reports rr WHERE rr.review_id=r.id) AS reports
       FROM reviews r JOIN companies c ON c.id=r.company_id JOIN users u ON u.id=r.client_user_id WHERE ${where} ORDER BY r.created_at DESC LIMIT 200`,
    params,
  );
  res.json({ reviews: rows.map((r) => ({ id: r.id, rating: r.rating, title: r.title, body: r.body, status: r.status, createdAt: r.created_at, companyName: r.company_name, companyId: r.company_id, removalRequested: !!r.removal_requested_at, removalReason: r.removal_reason, clientName: r.client_name, clientEmail: r.client_email, reports: r.reports ?? [] })) });
});

adminRouter.post('/reviews/:id/status', requireAdmin('reviews'), async (req, res) => {
  const { status } = z.object({ status: z.enum(['approved', 'removed', 'pending']) }).parse(req.body);
  const before = await one('SELECT status FROM reviews WHERE id=$1', [req.params.id]);
  const r = await one('UPDATE reviews SET status=$2, removal_requested_at=NULL WHERE id=$1 RETURNING company_id, rating', [req.params.id, status]);
  if (!r) throw notFound();
  if (status === 'approved' && before?.status !== 'approved') notifyCompany(r.company_id, { kind: 'review_live', title: `Your ${r.rating}-star review is live`, body: 'It now shows on your company page.', url: '/company/reviews' });
  await q('UPDATE review_reports SET resolved=true WHERE review_id=$1', [req.params.id]);
  await recomputeCompany(r.company_id);
  res.json({ ok: true });
});

/* ---------------- Who is talking to whom (no message text) ---------------- */

adminRouter.get('/chats', requireAdmin('chats'), async (req, res) => {
  const status = req.query.status === 'active' || req.query.status === 'closed' ? req.query.status : null;
  const term = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const params: unknown[] = [];
  const where: string[] = ['1=1'];
  if (status) { params.push(status); where.push(`t.status=$${params.length}`); }
  if (term) { params.push(`%${term}%`); where.push(`(c.name ILIKE $${params.length} OR u.name ILIKE $${params.length} OR d.name ILIKE $${params.length})`); }
  const rows = await q(
    `SELECT t.id, t.status, t.reported, t.created_at, t.last_message_at, t.client_messages, t.company_messages, t.closed_at, d.name AS developer_name, d.status AS developer_status,
            c.id AS company_id, c.name AS company_name, u.id AS client_id, u.name AS client_name, cl.company_name AS client_company
       FROM threads t JOIN developers d ON d.id=t.developer_id JOIN companies c ON c.id=t.company_id JOIN users u ON u.id=t.client_user_id LEFT JOIN clients cl ON cl.user_id=u.id
      WHERE ${where.join(' AND ')} ORDER BY t.last_message_at DESC NULLS LAST LIMIT 300`,
    params,
  );
  res.json({ threads: rows.map((t) => ({ id: t.id, status: t.status, reported: t.reported, createdAt: t.created_at, lastMessageAt: t.last_message_at, closedAt: t.closed_at, clientMessages: t.client_messages, companyMessages: t.company_messages, developerName: t.developer_name, developerStatus: t.developer_status, companyId: t.company_id, companyName: t.company_name, clientId: t.client_id, clientName: t.client_name, clientCompany: t.client_company })) });
});

/* ---------------- Reported chats only ---------------- */

adminRouter.get('/chats/reported', requireAdmin('chats'), async (_req, res) => {
  const rows = await q(
    `SELECT t.id, t.report_reason, t.reported_at, t.last_message_at, d.name AS developer_name, c.name AS company_name, u.name AS client_name, ru.name AS reported_by_name
       FROM threads t JOIN developers d ON d.id=t.developer_id JOIN companies c ON c.id=t.company_id JOIN users u ON u.id=t.client_user_id LEFT JOIN users ru ON ru.id=t.reported_by
      WHERE t.reported ORDER BY t.reported_at DESC LIMIT 200`,
  );
  res.json({ threads: rows.map((t) => ({ id: t.id, reason: t.report_reason, reportedAt: t.reported_at, lastMessageAt: t.last_message_at, developerName: t.developer_name, companyName: t.company_name, clientName: t.client_name, reportedBy: t.reported_by_name })) });
});

adminRouter.get('/chats/reported/:id', requireAdmin('chats'), async (req, res) => {
  const t = await one('SELECT * FROM threads WHERE id=$1 AND reported', [req.params.id]);
  if (!t) throw notFound('Only reported chats can be opened.');
  const messages = await q(`SELECT m.*, u.name AS sender_name FROM messages m JOIN users u ON u.id=m.sender_user_id WHERE m.thread_id=$1 ORDER BY m.created_at`, [t.id]);
  res.json({ thread: { id: t.id, reason: t.report_reason, reportedAt: t.reported_at }, messages: messages.map(shapeMessage) });
});

adminRouter.post('/chats/reported/:id/resolve', requireAdmin('chats'), async (req, res) => {
  await q('UPDATE threads SET reported=false WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

/* ---------------- Chat alerts: blocked attempts to share contact details ---------------- */

adminRouter.get('/chat-alerts', requireAdmin('chats'), async (req, res) => {
  const status = req.query.status === 'all' ? null : 'open';
  const rows = await q(
    `SELECT f.*, u.name AS user_name, u.email AS user_email, u.role AS user_role, u.status AS user_status, d.name AS developer_name, c.name AS company_name,
            (SELECT COUNT(*) FROM chat_flags f2 WHERE f2.user_id=f.user_id) AS attempts,
            (SELECT array_agg(DISTINCT p) FROM chat_flags f3, unnest(f3.patterns) p WHERE f3.user_id=f.user_id) AS all_patterns
       FROM chat_flags f JOIN users u ON u.id=f.user_id JOIN threads t ON t.id=f.thread_id JOIN developers d ON d.id=t.developer_id JOIN companies c ON c.id=t.company_id
      ${status ? `WHERE f.status='open'` : ''} ORDER BY f.created_at DESC LIMIT 300`,
  );
  res.json({
    alerts: rows.map((f) => ({
      id: f.id, threadId: f.thread_id, side: f.sender_side, body: f.body, patterns: f.patterns, status: f.status, createdAt: f.created_at,
      user: { id: f.user_id, name: f.user_name, email: f.user_email, role: f.user_role, status: f.user_status },
      developerName: f.developer_name, companyName: f.company_name, attempts: Number(f.attempts), allPatterns: f.all_patterns ?? [],
    })),
  });
});

adminRouter.post('/chat-alerts/:id/dismiss', requireAdmin('chats'), async (req, res) => {
  const r = await one(`UPDATE chat_flags SET status='dismissed', reviewed_by=$2, reviewed_at=now() WHERE id=$1 RETURNING id`, [req.params.id, req.user!.id]);
  if (!r) throw notFound();
  res.json({ ok: true });
});

/** Suspends the account that sent the message. A suspended account cannot sign in. */
adminRouter.post('/chat-alerts/:id/suspend', requireAdmin('chats'), async (req, res) => {
  const f = await one(`SELECT user_id FROM chat_flags WHERE id=$1`, [req.params.id]);
  if (!f) throw notFound();
  const u = await one(`UPDATE users SET status='suspended' WHERE id=$1 AND role<>'admin' RETURNING id`, [f.user_id]);
  if (!u) throw badRequest('This account cannot be suspended here.');
  await q(`UPDATE chat_flags SET status='suspended', reviewed_by=$2, reviewed_at=now() WHERE user_id=$1 AND status='open'`, [f.user_id, req.user!.id]);
  res.json({ ok: true });
});

adminRouter.post('/chat-alerts/:id/reactivate', requireAdmin('chats'), async (req, res) => {
  const f = await one(`SELECT user_id FROM chat_flags WHERE id=$1`, [req.params.id]);
  if (!f) throw notFound();
  await q(`UPDATE users SET status='active' WHERE id=$1 AND role<>'admin'`, [f.user_id]);
  res.json({ ok: true });
});

/* ---------------- Skills and synonyms ---------------- */

adminRouter.get('/skills', requireAdmin('skills'), async (_req, res) => {
  const rows = await q(`SELECT s.*, (SELECT COUNT(*) FROM developers d WHERE s.id = ANY(d.skill_ids) AND d.status='listed') AS developer_count FROM skills s ORDER BY s.sort_order, s.name`);
  res.json({ skills: rows.map((s) => ({ id: s.id, name: s.name, slug: s.slug, synonyms: s.synonyms, isPopular: s.is_popular, hasLanding: s.has_landing, sortOrder: s.sort_order, landing: s.landing, developerCount: Number(s.developer_count) })) });
});

const skillSchema = z.object({
  name: z.string().trim().min(1).max(60),
  synonyms: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  isPopular: z.boolean().default(false),
  hasLanding: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(10000).default(100),
  landing: z.any().optional().nullable(),
});

adminRouter.post('/skills', requireAdmin('skills'), async (req, res) => {
  const b = skillSchema.parse(req.body);
  const r = await one(`INSERT INTO skills(name, slug, synonyms, is_popular, has_landing, sort_order, landing) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, [b.name, slugify(b.name), b.synonyms, b.isPopular, b.hasLanding, b.sortOrder, b.landing ? JSON.stringify(b.landing) : null]).catch((e) => { if (e.code === '23505') throw badRequest('A skill with this name already exists.'); throw e; });
  invalidateSkills();
  res.status(201).json({ id: r!.id });
});

adminRouter.put('/skills/:id', requireAdmin('skills'), async (req, res) => {
  const b = skillSchema.parse(req.body);
  const r = await one(`UPDATE skills SET name=$2, slug=$3, synonyms=$4, is_popular=$5, has_landing=$6, sort_order=$7, landing=$8 WHERE id=$1 RETURNING id`, [Number(req.params.id), b.name, slugify(b.name), b.synonyms, b.isPopular, b.hasLanding, b.sortOrder, b.landing ? JSON.stringify(b.landing) : null]);
  if (!r) throw notFound();
  await q(`UPDATE developers d SET skills = (SELECT jsonb_agg(CASE WHEN (x->>'skillId')::int = $1 THEN jsonb_set(x, '{name}', to_jsonb($2::text)) ELSE x END) FROM jsonb_array_elements(d.skills) x) WHERE $1 = ANY(d.skill_ids)`, [Number(req.params.id), b.name]);
  invalidateSkills();
  res.json({ ok: true });
});

adminRouter.delete('/skills/:id', requireAdmin('skills'), async (req, res) => {
  const used = await one(`SELECT 1 FROM developers WHERE $1 = ANY(skill_ids) LIMIT 1`, [Number(req.params.id)]);
  if (used) throw badRequest('This skill is used by developers. Rename it or remove it from their profiles first.');
  await q('DELETE FROM skills WHERE id=$1', [Number(req.params.id)]);
  invalidateSkills();
  res.json({ ok: true });
});

/* ---------------- Website content ---------------- */

adminRouter.get('/content', requireAdmin('content'), async (_req, res) => {
  const keys = Object.keys(CONTENT_DEFAULTS);
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = await getContent(k);
  res.json({ content: out, defaults: CONTENT_DEFAULTS });
});

adminRouter.put('/content/:key', requireAdmin('content'), async (req, res) => {
  const key = String(req.params.key);
  if (!(key in CONTENT_DEFAULTS)) throw notFound();
  await putContent(key, req.body);
  res.json({ ok: true });
});

adminRouter.delete('/content/:key', requireAdmin('content'), async (req, res) => {
  await q('DELETE FROM site_content WHERE key=$1', [req.params.key]);
  res.json({ ok: true });
});

/* ---------------- SEO ---------------- */

adminRouter.get('/seo', requireAdmin('seo'), async (_req, res) => {
  const [pages, redirects] = await Promise.all([q('SELECT * FROM seo_pages ORDER BY path'), q('SELECT * FROM redirects ORDER BY from_path')]);
  res.json({ pages: pages.map((p) => ({ path: p.path, title: p.title, description: p.description, noindex: p.noindex, inSitemap: p.in_sitemap })), redirects: redirects.map((r) => ({ fromPath: r.from_path, toPath: r.to_path, statusCode: r.status_code })) });
});

adminRouter.put('/seo/pages', requireAdmin('seo'), async (req, res) => {
  const b = z.object({ path: z.string().trim().regex(/^\/[^\s]*$/), title: z.string().trim().max(120).nullable().optional(), description: z.string().trim().max(320).nullable().optional(), noindex: z.boolean().default(false), inSitemap: z.boolean().default(true) }).parse(req.body);
  await q(`INSERT INTO seo_pages(path, title, description, noindex, in_sitemap) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (path) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description, noindex=EXCLUDED.noindex, in_sitemap=EXCLUDED.in_sitemap, updated_at=now()`, [b.path, b.title ?? null, b.description ?? null, b.noindex, b.inSitemap]);
  res.json({ ok: true });
});

adminRouter.delete('/seo/pages', requireAdmin('seo'), async (req, res) => {
  const { path } = z.object({ path: z.string() }).parse(req.body);
  await q('DELETE FROM seo_pages WHERE path=$1', [path]);
  res.json({ ok: true });
});

adminRouter.put('/seo/redirects', requireAdmin('seo'), async (req, res) => {
  const b = z.object({ fromPath: z.string().trim().regex(/^\/[^\s]*$/), toPath: z.string().trim().min(1).max(500), statusCode: z.union([z.literal(301), z.literal(302), z.literal(307), z.literal(308)]).default(301) }).parse(req.body);
  if (b.fromPath === b.toPath) throw badRequest('A redirect cannot point to itself.');
  await q(`INSERT INTO redirects(from_path, to_path, status_code) VALUES ($1,$2,$3) ON CONFLICT (from_path) DO UPDATE SET to_path=EXCLUDED.to_path, status_code=EXCLUDED.status_code`, [b.fromPath, b.toPath, b.statusCode]);
  res.json({ ok: true });
});

adminRouter.delete('/seo/redirects', requireAdmin('seo'), async (req, res) => {
  const { fromPath } = z.object({ fromPath: z.string() }).parse(req.body);
  await q('DELETE FROM redirects WHERE from_path=$1', [fromPath]);
  res.json({ ok: true });
});

/* ---------------- Email templates ---------------- */

adminRouter.get('/emails', requireAdmin('emails'), async (_req, res) => {
  const [templates, log] = await Promise.all([q('SELECT * FROM email_templates ORDER BY name'), q('SELECT id, to_email, template_key, subject, status, error, created_at FROM email_log ORDER BY created_at DESC LIMIT 100')]);
  res.json({ templates: templates.map((t) => ({ key: t.key, name: t.name, subject: t.subject, body: t.body, placeholders: t.placeholders, updatedAt: t.updated_at })), defaults: DEFAULT_EMAIL_TEMPLATES, log: log.map((l) => ({ id: l.id, to: l.to_email, templateKey: l.template_key, subject: l.subject, status: l.status, error: l.error, createdAt: l.created_at })) });
});

adminRouter.put('/emails/:key', requireAdmin('emails'), async (req, res) => {
  const b = z.object({ subject: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(10000) }).parse(req.body);
  const r = await one('UPDATE email_templates SET subject=$2, body=$3, updated_at=now() WHERE key=$1 RETURNING key', [req.params.key, b.subject, b.body]);
  if (!r) throw notFound();
  res.json({ ok: true });
});

/* ---------------- Settings ---------------- */

adminRouter.get('/settings', requireAdmin('settings'), async (_req, res) => {
  res.json({ site: await getSiteSettings(), defaults: DEFAULT_SITE });
});

adminRouter.put('/settings', requireAdmin('settings'), async (req, res) => {
  const b = z.object({
    siteName: z.string().trim().min(1).max(60), tagline: z.string().trim().max(160), contactEmail: z.string().trim().max(200), contactPhone: z.string().trim().max(40), address: z.string().trim().max(300),
    social: z.object({ linkedin: z.string().max(300).optional(), twitter: z.string().max(300).optional(), facebook: z.string().max(300).optional(), instagram: z.string().max(300).optional(), youtube: z.string().max(300).optional() }).default({}),
    logoUrl: z.string().max(500).nullable().default(null),
  }).parse(req.body);
  await putSetting('site', b);
  res.json({ ok: true });
});

/* ---------------- Notification settings ---------------- */

adminRouter.get('/notifications', requireAdmin('settings'), async (_req, res) => {
  const log = await q('SELECT id, channel, provider, to_phone, kind, status, error, created_at FROM notification_log ORDER BY created_at DESC LIMIT 100');
  res.json({ settings: await getNotificationSettings(), defaults: DEFAULT_NOTIFICATIONS, provider: notifyProvider, log: log.map((l) => ({ id: l.id, channel: l.channel, provider: l.provider, to: l.to_phone.replace(/\d(?=\d{4})/g, '•'), kind: l.kind, status: l.status, error: l.error, createdAt: l.created_at })) });
});

adminRouter.put('/notifications', requireAdmin('settings'), async (req, res) => {
  const b = z.object({ whatsappEnabled: z.boolean(), smsEnabled: z.boolean(), notifyOnChat: z.boolean(), notifyOnOffer: z.boolean(), notifyOnProposal: z.boolean() }).parse(req.body);
  await putSetting('notifications', b);
  res.json({ ok: true });
});

/* ---------------- Reports ---------------- */

function reportRange(req: any) {
  const to = req.query.to ? new Date(String(req.query.to) + 'T23:59:59') : new Date();
  const from = req.query.from ? new Date(String(req.query.from)) : new Date(to.getTime() - 90 * 86400000);
  return { from: isNaN(from.getTime()) ? new Date(Date.now() - 90 * 86400000) : from, to: isNaN(to.getTime()) ? new Date() : to };
}

async function buildReports(from: Date, to: Date) {
  const P = [from, to];
  const n = (x: any) => Number(x ?? 0);
  const [revenue, monthly, payments, refunds, hiring, offers, signups, searches] = await Promise.all([
    one(`SELECT COALESCE(SUM(amount_paise) FILTER (WHERE kind='payment'),0) AS paid, COALESCE(SUM(-amount_paise) FILTER (WHERE kind='refund'),0) AS refunded, COUNT(*) FILTER (WHERE kind='payment') AS payments, COUNT(*) FILTER (WHERE kind='refund') AS refunds FROM ledger_entries WHERE created_at BETWEEN $1 AND $2`, P),
    q(`SELECT to_char(date_trunc('month', l.created_at), 'YYYY-MM') AS month,
              COALESCE(SUM(l.amount_paise) FILTER (WHERE l.kind='payment'),0) AS paid, COALESCE(SUM(-l.amount_paise) FILTER (WHERE l.kind='refund'),0) AS refunded,
              COALESCE(SUM(l.amount_paise) FILTER (WHERE l.kind='payment' AND o.purpose='slots'),0) AS slots_paise,
              COALESCE(SUM(l.amount_paise) FILTER (WHERE l.kind='payment' AND o.purpose='featured'),0) AS featured_paise,
              COALESCE(SUM(l.amount_paise) FILTER (WHERE l.kind='payment' AND o.purpose='client_hire'),0) AS hire_paise
         FROM ledger_entries l LEFT JOIN orders o ON o.id=l.order_id WHERE l.created_at BETWEEN $1 AND $2 GROUP BY 1 ORDER BY 1`, P),
    q(`SELECT o.paid_at, o.purpose, o.slots, o.amount_paise, o.razorpay_payment_id, c.name AS company_name, u.name AS client_name, i.number AS invoice FROM orders o LEFT JOIN companies c ON c.id=o.company_id LEFT JOIN users u ON u.id=o.client_user_id LEFT JOIN invoices i ON i.order_id=o.id WHERE o.status='paid' AND o.paid_at BETWEEN $1 AND $2 ORDER BY o.paid_at DESC LIMIT 2000`, P),
    q(`SELECT r.created_at, r.processed_at, r.status, r.amount_paise, r.percent, c.name AS company_name, d.name AS developer_name, r.razorpay_refund_id FROM refunds r JOIN companies c ON c.id=r.company_id JOIN slots s ON s.id=r.slot_id LEFT JOIN developers d ON d.id=s.developer_id WHERE r.created_at BETWEEN $1 AND $2 ORDER BY r.created_at DESC LIMIT 2000`, P),
    q(`SELECT s.closed_at, s.outcome, s.starts_at, s.ends_at, s.price_paise, c.name AS company_name, d.name AS developer_name, d.role_title FROM slots s JOIN companies c ON c.id=s.company_id LEFT JOIN developers d ON d.id=s.developer_id WHERE s.status='closed' AND s.closed_at BETWEEN $1 AND $2 ORDER BY s.closed_at DESC LIMIT 2000`, P),
    one(`SELECT COUNT(*) AS sent, COUNT(*) FILTER (WHERE status='accepted') AS accepted, COUNT(*) FILTER (WHERE status='rejected') AS rejected FROM offers WHERE created_at BETWEEN $1 AND $2`, P),
    one(`SELECT COUNT(*) FILTER (WHERE role='client') AS clients, COUNT(*) FILTER (WHERE role='company') AS companies FROM users WHERE created_at BETWEEN $1 AND $2`, P),
    one(`SELECT COUNT(*) AS searches, COUNT(*) FILTER (WHERE kind='jd') AS jd FROM search_log WHERE created_at BETWEEN $1 AND $2`, P),
  ]);
  const hired = hiring.filter((h) => h.outcome === 'hired').length;
  return {
    range: { from: from.toISOString(), to: to.toISOString() },
    summary: { paidPaise: n(revenue?.paid), refundedPaise: n(revenue?.refunded), netPaise: n(revenue?.paid) - n(revenue?.refunded), payments: n(revenue?.payments), refunds: n(revenue?.refunds), slotsClosed: hiring.length, hired, hireRate: hiring.length ? Math.round((hired / hiring.length) * 100) : null, offersSent: n(offers?.sent), offersAccepted: n(offers?.accepted), newClients: n(signups?.clients), newCompanies: n(signups?.companies), searches: n(searches?.searches), jdSearches: n(searches?.jd) },
    monthly: monthly.map((m) => ({ month: m.month, paidPaise: n(m.paid), refundedPaise: n(m.refunded), netPaise: n(m.paid) - n(m.refunded), slotsPaise: n(m.slots_paise), featuredPaise: n(m.featured_paise), hirePaise: n(m.hire_paise) })),
    payments: payments.map((p) => ({ paidAt: p.paid_at, purpose: p.purpose, slots: p.slots, amountPaise: p.amount_paise, paymentId: p.razorpay_payment_id, companyName: p.company_name, clientName: p.client_name, invoice: p.invoice })),
    refunds: refunds.map((r) => ({ createdAt: r.created_at, processedAt: r.processed_at, status: r.status, amountPaise: r.amount_paise, percent: r.percent, companyName: r.company_name, developerName: r.developer_name, refundId: r.razorpay_refund_id })),
    hiring: hiring.map((h) => ({ closedAt: h.closed_at, outcome: h.outcome, startsAt: h.starts_at, endsAt: h.ends_at, pricePaise: h.price_paise, companyName: h.company_name, developerName: h.developer_name, roleTitle: h.role_title })),
  };
}

adminRouter.get('/reports', requireAdmin('reports'), async (req, res) => {
  const { from, to } = reportRange(req);
  res.json(await buildReports(from, to));
});

adminRouter.get('/reports/export.csv', requireAdmin('reports'), async (req, res) => {
  const { from, to } = reportRange(req);
  const type = String(req.query.type ?? 'revenue');
  const r = await buildReports(from, to);
  const rupees = (rows: any[], keys: string[]) => rows.map((row) => { const out = { ...row }; for (const k of keys) out[k.replace('Paise', 'Inr')] = (row[k] / 100).toFixed(2); return out; });
  let csv: string;
  if (type === 'payments') csv = toCsv(rupees(r.payments, ['amountPaise']), ['paidAt', 'purpose', 'slots', 'amountInr', 'companyName', 'clientName', 'invoice', 'paymentId']);
  else if (type === 'refunds') csv = toCsv(rupees(r.refunds, ['amountPaise']), ['createdAt', 'processedAt', 'status', 'amountInr', 'percent', 'companyName', 'developerName', 'refundId']);
  else if (type === 'hiring') csv = toCsv(rupees(r.hiring, ['pricePaise']), ['closedAt', 'outcome', 'companyName', 'developerName', 'roleTitle', 'startsAt', 'endsAt', 'priceInr']);
  else csv = toCsv(rupees(r.monthly, ['paidPaise', 'refundedPaise', 'netPaise', 'slotsPaise', 'featuredPaise', 'hirePaise']), ['month', 'paidInr', 'refundedInr', 'netInr', 'slotsInr', 'featuredInr', 'hireInr']);
  res.setHeader('content-type', 'text/csv; charset=utf-8');
  res.setHeader('content-disposition', `attachment; filename="report-${type}-${from.toISOString().slice(0, 10)}-to-${to.toISOString().slice(0, 10)}.csv"`);
  res.send(csv);
});

/* ---------------- Leads & demand analytics ---------------- */

adminRouter.get('/analytics', requireAdmin('reports'), async (req, res) => {
  res.json(await siteAnalytics(rangeFromQuery(req.query)));
});

adminRouter.get('/analytics/export.csv', requireAdmin('reports'), async (req, res) => {
  const range = rangeFromQuery(req.query);
  const a = await siteAnalytics(range);
  const type = String(req.query.type ?? 'sources');
  let csv: string;
  if (type === 'skills') csv = toCsv(a.skills, ['name', 'searches', 'requirements', 'shortlists', 'hires', 'hireRate', 'listed', 'lowSupply']);
  else if (type === 'cities') csv = toCsv(a.cities, ['city', 'visits', 'clients', 'companies', 'requirements', 'shortlists']);
  else if (type === 'daily') csv = toCsv(a.daily, ['day', 'visits', 'signups', 'requirements', 'shortlists']);
  else if (type === 'pages') csv = toCsv(a.landingPages, ['path', 'visits', 'signups']);
  else csv = toCsv(a.sources, ['source', 'visits', 'clients', 'companies', 'contacts', 'leads', 'signupRate', 'requirements', 'shortlists', 'hires', 'hireRate']);
  res.setHeader('content-type', 'text/csv; charset=utf-8');
  res.setHeader('content-disposition', `attachment; filename="leads-${type}-${range.from.toISOString().slice(0, 10)}-to-${range.to.toISOString().slice(0, 10)}.csv"`);
  res.send(csv);
});

/* ---------------- Admin users ---------------- */

adminRouter.get('/admins', requireAdmin('admins'), async (_req, res) => {
  const rows = await q(`SELECT id, name, email, permissions, status, created_at, last_login_at FROM users WHERE role='admin' ORDER BY created_at`);
  res.json({ admins: rows.map((r) => ({ id: r.id, name: r.name, email: r.email, permissions: r.permissions, status: r.status, createdAt: r.created_at, lastLoginAt: r.last_login_at })), allPermissions: ADMIN_PERMISSIONS });
});

adminRouter.post('/admins', requireAdmin('admins'), async (req, res) => {
  const b = z.object({ name: z.string().trim().min(2).max(100), email: z.email(), password: z.string().min(8).max(128), permissions: z.array(z.string()).default(['*']) }).parse(req.body);
  const perms = b.permissions.filter((p) => p === '*' || (ADMIN_PERMISSIONS as readonly string[]).includes(p));
  const r = await one(`INSERT INTO users(email, password_hash, role, name, permissions) VALUES ($1,$2,'admin',$3,$4) RETURNING id`, [b.email, await hashPassword(b.password), b.name, perms]).catch((e) => { if (e.code === '23505') throw badRequest('An account with this email already exists.'); throw e; });
  res.status(201).json({ id: r!.id });
});

adminRouter.put('/admins/:id', requireAdmin('admins'), async (req, res) => {
  const b = z.object({ permissions: z.array(z.string()).optional(), status: z.enum(['active', 'suspended']).optional(), password: z.string().min(8).max(128).optional() }).parse(req.body);
  if (req.params.id === req.user!.id && b.status === 'suspended') throw badRequest('You cannot suspend your own account.');
  const sets: string[] = []; const params: unknown[] = [req.params.id];
  if (b.permissions) { params.push(b.permissions.filter((p) => p === '*' || (ADMIN_PERMISSIONS as readonly string[]).includes(p))); sets.push(`permissions=$${params.length}`); }
  if (b.status) { params.push(b.status); sets.push(`status=$${params.length}`); }
  if (b.password) { params.push(await hashPassword(b.password)); sets.push(`password_hash=$${params.length}`); }
  if (!sets.length) throw badRequest('Nothing to update.');
  const r = await one(`UPDATE users SET ${sets.join(', ')} WHERE id=$1 AND role='admin' RETURNING id`, params);
  if (!r) throw notFound();
  res.json({ ok: true });
});

/* ---------------- Plans and payments ---------------- */

adminRouter.get('/billing', requireAdmin('billing'), async (_req, res) => {
  const [billing, companies, payments, refunds, invoices] = await Promise.all([
    getBilling(),
    q(`SELECT c.id, c.name, c.slug, c.status,
              COUNT(s.id) FILTER (WHERE s.status='available') AS available, COUNT(s.id) FILTER (WHERE s.status='active') AS active, COUNT(s.id) AS total_slots,
              COALESCE((SELECT SUM(amount_paise) FROM ledger_entries l WHERE l.company_id=c.id AND l.kind='payment'),0) AS paid_paise,
              COALESCE((SELECT SUM(-amount_paise) FROM ledger_entries l WHERE l.company_id=c.id AND l.kind='refund'),0) AS refunded_paise
         FROM companies c LEFT JOIN slots s ON s.company_id=c.id GROUP BY c.id HAVING COUNT(s.id) > 0 ORDER BY c.name`),
    q(`SELECT o.id, o.purpose, o.slots, o.amount_paise, o.status, o.razorpay_order_id, o.razorpay_payment_id, o.created_at, o.paid_at, c.name AS company_name, u.name AS client_name, i.number AS invoice_number, i.id AS invoice_id
         FROM orders o LEFT JOIN companies c ON c.id=o.company_id LEFT JOIN users u ON u.id=o.client_user_id LEFT JOIN invoices i ON i.order_id=o.id ORDER BY o.created_at DESC LIMIT 200`),
    q(`SELECT r.*, c.name AS company_name, d.name AS developer_name FROM refunds r JOIN companies c ON c.id=r.company_id LEFT JOIN slots s ON s.id=r.slot_id
         LEFT JOIN detail_requests dr ON dr.id=r.detail_request_id LEFT JOIN developers d ON d.id=COALESCE(s.developer_id, dr.developer_id) ORDER BY r.created_at DESC LIMIT 200`),
    q(`SELECT i.id, i.number, i.amount_paise, i.issued_at, c.name AS company_name FROM invoices i LEFT JOIN companies c ON c.id=i.company_id ORDER BY i.issued_at DESC LIMIT 200`),
  ]);
  res.json({
    settings: billing, defaults: DEFAULT_BILLING, invoiceSettings: await getInvoiceSettings(),
    companies: companies.map((c) => ({ id: c.id, name: c.name, slug: c.slug, status: c.status, available: Number(c.available), active: Number(c.active), totalSlots: Number(c.total_slots), paidPaise: Number(c.paid_paise), refundedPaise: Number(c.refunded_paise) })),
    payments: payments.map((p) => ({ id: p.id, purpose: p.purpose, slots: p.slots, amountPaise: p.amount_paise, status: p.status, razorpayOrderId: p.razorpay_order_id, paymentId: p.razorpay_payment_id, createdAt: p.created_at, paidAt: p.paid_at, companyName: p.company_name, clientName: p.client_name, invoiceNumber: p.invoice_number, invoiceId: p.invoice_id })),
    refunds: refunds.map((r) => ({ id: r.id, amountPaise: r.amount_paise, percent: r.percent, status: r.status, attempts: r.attempts, lastError: r.last_error, razorpayRefundId: r.razorpay_refund_id, createdAt: r.created_at, processedAt: r.processed_at, companyName: r.company_name, developerName: r.developer_name })),
    invoices: invoices.map((i) => ({ id: i.id, number: i.number, amountPaise: i.amount_paise, issuedAt: i.issued_at, companyName: i.company_name })),
  });
});

adminRouter.put('/billing/settings', requireAdmin('billing'), async (req, res) => {
  const b = z.object({
    pricePerDeveloperPaise: z.number().int().min(100).max(100000000),
    refundPercent: z.number().int().min(0).max(100),
    listingDays: z.number().int().min(1).max(365),
    maxSlotsPerPurchase: z.number().int().min(1).max(10000),
    clientHireChargeEnabled: z.boolean(),
    clientHireChargePaise: z.number().int().min(0).max(100000000),
    unlockPricePaise: z.number().int().min(0).max(100000000).default(DEFAULT_BILLING.unlockPricePaise ?? 99900),
    gstPercent: z.number().min(0).max(50),
    featuredPricePaise: z.number().int().min(0).max(100000000).default(499900),
    featuredDays: z.number().int().min(1).max(365).default(30),
    verificationPricePaise: z.number().int().min(0).max(100000000).default(0),
    screeningEnabled: z.boolean().default(false),
    screeningPricePaise: z.number().int().min(0).max(100000000).default(0),
  }).parse(req.body);
  await putSetting('billing', { ...b, currency: 'INR' });
  res.json({ ok: true });
});

adminRouter.get('/billing/invoices/:id', requireAdmin('billing'), async (req, res) => {
  res.json({ invoice: await loadInvoice(String(req.params.id), { admin: true }) });
});

adminRouter.get('/billing/invoices/:id/pdf', requireAdmin('billing'), async (req, res) => {
  await sendPdf(res, await loadInvoice(String(req.params.id), { admin: true }), req.query.view === '1');
});

/** Seller details on every new invoice (old invoices keep what they were issued with). */
adminRouter.put('/billing/invoice-settings', requireAdmin('billing'), async (req, res) => {
  const b = z.object({
    legalName: z.string().trim().max(200).default(''),
    gstin: z.string().max(20).default(''),
    address: z.string().trim().max(500).default(''),
    stateCode: z.string().max(2).default(''),
    sacCode: z.string().trim().regex(/^\d{0,8}$/, 'SAC code is digits only, like 998599.').default('998599'),
    email: z.union([z.literal(''), z.string().trim().email()]).default(''),
    note: z.string().trim().max(300).default(''),
  }).parse(req.body);
  const gstin = normalizeGstin(b.gstin);
  if (gstin && !gstinStateCode(gstin)) throw badRequest('This GSTIN does not look right. It has 15 characters, like 27ABCDE1234F1Z5.');
  const stateCode = gstinStateCode(gstin) ?? (GST_STATES.some((s) => s.code === b.stateCode) ? b.stateCode : '');
  await putSetting('invoice', { ...b, gstin, stateCode });
  res.json({ ok: true, gstin, stateCode });
});

adminRouter.post('/billing/refunds/:id/retry', requireAdmin('billing'), async (req, res) => {
  await q(`UPDATE refunds SET status='pending', attempts=0 WHERE id=$1 AND status='failed'`, [req.params.id]);
  await executeRefund(String(req.params.id));
  const r = await one('SELECT status, last_error FROM refunds WHERE id=$1', [req.params.id]);
  res.json({ status: r?.status, lastError: r?.last_error });
});

adminRouter.post('/billing/run-jobs', requireAdmin('billing'), async (_req, res) => {
  res.json(await processDueSlots());
});

/* ---------------- Contact messages ---------------- */

adminRouter.get('/contact-messages', requireAdmin('content'), async (_req, res) => {
  const rows = await q('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 200');
  res.json({ messages: rows.map((m) => ({ id: m.id, name: m.name, email: m.email, company: m.company, role: m.role, topic: m.topic, subject: m.subject, message: m.message, createdAt: m.created_at })) });
});

/* ---------------- Requirement leads (posted without an account) ---------------- */

adminRouter.get('/leads', requireAdmin('clients'), async (req, res) => {
  const status = z.enum(['all', 'new', 'contacted', 'converted', 'closed']).catch('all').parse(req.query.status ?? 'all');
  const rows = await q(`SELECT l.*, (SELECT id FROM users u WHERE u.email=l.email LIMIT 1) AS user_id FROM requirement_leads l ${status === 'all' ? '' : 'WHERE l.status=$1'} ORDER BY l.created_at DESC LIMIT 300`, status === 'all' ? [] : [status]);
  const counts = await one(`SELECT COUNT(*) FILTER (WHERE status='new') AS new, COUNT(*) AS total FROM requirement_leads`);
  res.json({
    counts: { new: Number(counts?.new ?? 0), total: Number(counts?.total ?? 0) },
    leads: rows.map((l) => ({ id: l.id, token: l.token, name: l.name, email: l.email, companyName: l.company_name, skills: l.skills, minYears: l.min_years, budgetPaise: l.budget_paise, budgetUnit: l.budget_unit, engagement: l.engagement, city: l.city, notes: l.notes, matchCount: l.match_count, alerts: l.alerts, status: l.status, adminNote: l.admin_note, hasAccount: !!l.user_id, createdAt: l.created_at })),
  });
});

adminRouter.post('/leads/:id', requireAdmin('clients'), async (req, res) => {
  const b = z.object({ status: z.enum(['new', 'contacted', 'converted', 'closed']), adminNote: z.string().trim().max(2000).optional().nullable() }).parse(req.body);
  const r = await one('UPDATE requirement_leads SET status=$2, admin_note=COALESCE($3, admin_note), updated_at=now() WHERE id=$1 RETURNING id', [req.params.id, b.status, b.adminNote ?? null]);
  if (!r) throw notFound();
  res.json({ ok: true });
});

/* ---------------- Free resource leads ---------------- */

const LEAD_SQL = `SELECT id, resource_slug, name, email, company, role, source_path, downloads, created_at, last_seen_at FROM resource_leads`;
const shapeLead = (l: any) => ({ id: l.id, resource: l.resource_slug, name: l.name, email: l.email, company: l.company, role: l.role, sourcePath: l.source_path, downloads: l.downloads, createdAt: l.created_at, lastSeenAt: l.last_seen_at });

adminRouter.get('/resource-leads', requireAdmin('content'), async (req, res) => {
  const resource = typeof req.query.resource === 'string' && req.query.resource ? req.query.resource : null;
  const [rows, counts] = await Promise.all([
    q(`${LEAD_SQL} WHERE ($1::text IS NULL OR resource_slug=$1) ORDER BY created_at DESC LIMIT 500`, [resource]),
    q(`SELECT resource_slug, COUNT(*)::int AS leads, COALESCE(SUM(downloads),0)::int AS downloads, COUNT(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS week FROM resource_leads GROUP BY resource_slug`),
  ]);
  res.json({ leads: rows.map(shapeLead), counts: counts.map((c) => ({ resource: c.resource_slug, leads: c.leads, downloads: c.downloads, week: c.week })) });
});

adminRouter.get('/resource-leads/export.csv', requireAdmin('content'), async (_req, res) => {
  const rows = (await q(`${LEAD_SQL} ORDER BY created_at DESC`)).map(shapeLead);
  res.setHeader('content-type', 'text/csv; charset=utf-8');
  res.setHeader('content-disposition', `attachment; filename="resource-leads-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(toCsv(rows, ['createdAt', 'resource', 'name', 'email', 'company', 'role', 'downloads', 'lastSeenAt', 'sourcePath']));
});

/* ---------------- Screening requests ---------------- */

adminRouter.get('/screenings', requireAdmin('companies'), async (_req, res) => {
  const rows = await q(
    `SELECT s.*, d.name AS developer_name, d.role_title, c.name AS company_name, u.name AS client_name, u.email AS client_email
       FROM screenings s JOIN developers d ON d.id=s.developer_id JOIN companies c ON c.id=d.company_id JOIN users u ON u.id=s.client_user_id
      WHERE s.status<>'awaiting_payment' ORDER BY (s.status='paid') DESC, s.created_at DESC LIMIT 200`,
  );
  res.json({ screenings: rows.map((r) => ({ id: r.id, status: r.status, focus: r.focus, videoUrl: r.video_url, questions: r.questions, adminNote: r.admin_note, createdAt: r.created_at, completedAt: r.completed_at, developerName: r.developer_name, roleTitle: r.role_title, companyName: r.company_name, clientName: r.client_name, clientEmail: r.client_email })) });
});

adminRouter.post('/screenings/:id/complete', requireAdmin('companies'), async (req, res) => {
  const b = z.object({ videoUrl: z.string().trim().url().max(500), questions: z.string().trim().min(3).max(5000), note: z.string().trim().max(2000).optional() }).parse(req.body);
  const r = await one(`UPDATE screenings SET status='completed', video_url=$2, questions=$3, admin_note=$4, completed_at=now() WHERE id=$1 AND status IN ('paid','completed') RETURNING *`, [req.params.id, b.videoUrl, b.questions, b.note ?? null]);
  if (!r) throw notFound('Screening not found or not paid yet.');
  const [client, dev] = await Promise.all([one('SELECT name, email FROM users WHERE id=$1', [r.client_user_id]), one('SELECT name FROM developers WHERE id=$1', [r.developer_id])]);
  if (client) sendLater('screening_ready', client.email, { name: client.name, developerName: dev?.name ?? 'the developer', videoUrl: b.videoUrl, questions: b.questions, note: b.note ?? '', screeningUrl: `${config.publicSiteUrl}/client/screening` });
  res.json({ ok: true });
});

/* ---------------- Homepage logos ---------------- */

const logoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024 } });
const logoLink = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || v.startsWith('/') || /^https?:\/\/[^\s]+$/i.test(v), 'Link must start with https:// or /')
  .transform((v) => v || null);
const logoFields = z.object({
  name: z.string().trim().min(1, 'Enter the company name.').max(120),
  link: logoLink.optional(),
  position: z.coerce.number().int().min(0).max(100000).optional(),
  visible: z.union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')]).optional(),
});

adminRouter.get('/homepage-logos', requireAdmin('content'), async (_req, res) => {
  const rows = await q('SELECT id, name, link, position, visible FROM homepage_logos ORDER BY position, created_at');
  res.json({ heading: await logoWallHeading(), defaultHeading: DEFAULT_LOGO_WALL_HEADING, logos: rows.map(serializeLogo) });
});

adminRouter.put('/homepage-logos/heading', requireAdmin('content'), async (req, res) => {
  const { heading } = z.object({ heading: z.string().trim().max(120) }).parse(req.body);
  await putSetting('logo_wall', { heading });
  res.json({ heading: await logoWallHeading() });
});

async function readLogoFile(file: Express.Multer.File | undefined) {
  if (!file) return null;
  const ext = sniff(file.buffer);
  if (!ext || !['.png', '.jpg', '.webp'].includes(ext)) throw badRequest('Upload a PNG, JPG or WebP image.');
  const key = newKey('homepage-logos', ext);
  await putFile(key, file.buffer, MIME[ext]);
  return key;
}

adminRouter.post('/homepage-logos', requireAdmin('content'), logoUpload.single('file'), async (req, res) => {
  const b = logoFields.parse(req.body);
  if (!req.file) throw badRequest('Choose a logo image.');
  const key = await readLogoFile(req.file);
  const pos = b.position ?? Number((await one<{ n: number }>('SELECT COALESCE(MAX(position), 0) + 10 AS n FROM homepage_logos'))?.n ?? 10);
  const r = await one(
    'INSERT INTO homepage_logos (name, link, logo_key, position, visible) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, link, position, visible',
    [b.name, b.link ?? null, key, pos, b.visible ?? true],
  );
  res.status(201).json({ logo: serializeLogo(r) });
});

adminRouter.put('/homepage-logos/:id', requireAdmin('content'), logoUpload.single('file'), async (req, res) => {
  const cur = await one('SELECT * FROM homepage_logos WHERE id=$1', [req.params.id]);
  if (!cur) throw notFound();
  const b = logoFields.partial().parse(req.body);
  const key = await readLogoFile(req.file);
  const r = await one(
    `UPDATE homepage_logos SET name=$2, link=$3, position=$4, visible=$5, logo_key=$6 WHERE id=$1 RETURNING id, name, link, position, visible`,
    [cur.id, b.name ?? cur.name, b.link === undefined ? cur.link : b.link, b.position ?? cur.position, b.visible ?? cur.visible, key ?? cur.logo_key],
  );
  if (key) await deleteFile(cur.logo_key);
  res.json({ logo: serializeLogo(r) });
});

adminRouter.delete('/homepage-logos/:id', requireAdmin('content'), async (req, res) => {
  const cur = await one('DELETE FROM homepage_logos WHERE id=$1 RETURNING logo_key', [req.params.id]);
  if (!cur) throw notFound();
  await deleteFile(cur.logo_key);
  res.json({ ok: true });
});

/* ---------------- Support chat ---------------- */

adminRouter.get('/support', requireAdmin('chats'), async (req, res) => {
  const status = z.enum(['open', 'closed', 'all']).catch('open').parse(req.query.status);
  res.json({ conversations: await listForAdmin(status) });
});

adminRouter.get('/support/:id', requireAdmin('chats'), async (req, res) => {
  res.json(await getForAdmin(z.uuid().parse(req.params.id)));
});

adminRouter.post('/support/:id/messages', requireAdmin('chats'), async (req, res) => {
  const { body } = z.object({ body: z.string().trim().min(1, 'Please write a message.').max(4000) }).parse(req.body);
  res.status(201).json({ message: await replyAsAdmin(req.user!.id, z.uuid().parse(req.params.id), body) });
});

adminRouter.post('/support/:id/status', requireAdmin('chats'), async (req, res) => {
  const { status } = z.object({ status: z.enum(['open', 'closed']) }).parse(req.body);
  await setSupportStatus(z.uuid().parse(req.params.id), status);
  res.json({ ok: true });
});
