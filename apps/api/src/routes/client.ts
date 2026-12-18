import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../lib/auth';
import { one, q, tx } from '../lib/db';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { getBilling } from '../lib/settings';
import { sendLater } from '../lib/email';
import { devForPublicProfile, serializeDeveloper } from '../services/developers';
import { cancelDetailRequest, requestStatus, revealedDevelopers, sendDetailRequest } from '../services/requests';
import { createClientHireOrder, createScreeningOrder } from '../services/billing';
import { razorpay } from '../services/razorpay';
import { recomputeCompany } from '../services/company';
import { config } from '../config';
import { maskContactDetails } from '@benchhire/shared';
import { alertDeveloperShortlisted } from '../services/leads';
import { recordEvent } from '../services/events';
import { toggleAlert } from '../services/alerts';
import { resolveSkill } from '../services/skills';
import { openThread } from '../services/chat';
import { clientNotHiring, completeHire, hireQuote } from '../services/unlock';
import { notifyCompany } from '../services/notifications';
import { emailInvoice, loadInvoice, parseBillingDetails, sendPdf } from '../services/invoice';
import { askReplacement } from '../services/guarantee';
import { getFile, sendVideo } from '../lib/storage';
import path from 'node:path';

export const clientRouter = Router();

/**
 * Developer profile. Visitors get a limited profile (no company, work history, education or projects).
 * Signed-in clients get the full profile; projects and the company stay hidden until the company approves.
 */
clientRouter.get('/developers/:id', async (req, res) => {
  if (!req.user) {
    const v = await one(`SELECT d.*, c.status AS company_status FROM developers d JOIN companies c ON c.id=d.company_id WHERE d.id=$1`, [req.params.id]);
    if (!v || v.status !== 'listed' || v.company_status !== 'approved') throw notFound('This developer is no longer listed.');
    const vc = await one('SELECT rating_avg, review_count, verified FROM companies WHERE id=$1', [v.company_id]);
    return res.json({ developer: devForPublicProfile(v, vc), detailStatus: 'none', shortlisted: false, threadId: null, screening: null, hireCharge: null, visitor: true });
  }
  const d = await one(`SELECT d.*, c.status AS company_status FROM developers d JOIN companies c ON c.id=d.company_id WHERE d.id=$1`, [req.params.id]);
  if (!d || d.status === 'removed') throw notFound('This developer is no longer listed.');
  if (req.user.role === 'company') {
    if (req.user.companyId !== d.company_id) throw forbidden('Sign in as a client to view developer profiles.');
  } else if (req.user.role === 'client' && (d.status !== 'listed' || d.company_status !== 'approved')) {
    throw notFound('This developer is no longer listed.');
  }
  const company = await one('SELECT * FROM companies WHERE id=$1', [d.company_id]);
  const isOwner = req.user.role === 'company' && req.user.companyId === d.company_id;
  if (req.user.role === 'client') recordEvent(d.company_id, 'profile_view', d.id, req.user.id);
  const detailStatus = req.user.role === 'client' ? await requestStatus(req.user.id, d.id) : 'none';
  const [shortlisted, thread, billing] = await Promise.all([
    req.user.role === 'client' ? one('SELECT 1 FROM shortlists WHERE client_user_id=$1 AND developer_id=$2', [req.user.id, d.id]) : null,
    req.user.role === 'client' ? one('SELECT id FROM threads WHERE client_user_id=$1 AND developer_id=$2', [req.user.id, d.id]) : null,
    getBilling(),
  ]);
  res.json({
    developer: serializeDeveloper(req.user.role, d, company, { isOwner, revealed: detailStatus === 'approved' }),
    detailStatus,
    shortlisted: !!shortlisted,
    threadId: thread?.id ?? null,
    screening: billing.screeningEnabled ? { pricePaise: billing.screeningPricePaise ?? 0 } : null,
    hireCharge: billing.clientHireChargeEnabled ? { amountPaise: billing.clientHireChargePaise } : null,
  });
});

/** Uploaded intro video: signed-in clients (listed developers only) and admins. */
clientRouter.get('/developers/:id/intro-video', async (req, res) => {
  if (!req.user || !['client', 'admin'].includes(req.user.role)) throw forbidden('Sign in as a client to watch intro videos.');
  const d = await one(`SELECT d.intro_video_key, d.status, c.status AS company_status FROM developers d JOIN companies c ON c.id=d.company_id WHERE d.id=$1`, [req.params.id]);
  if (!d?.intro_video_key || (req.user.role === 'client' && (d.status !== 'listed' || d.company_status !== 'approved'))) throw notFound('No intro video.');
  const f = await getFile(d.intro_video_key);
  sendVideo(req, res, f.body, path.extname(d.intro_video_key));
});

clientRouter.use(requireRole('client'));

clientRouter.get('/me', async (req, res) => {
  const u = req.user!;
  const [profile, counts] = await Promise.all([
    one('SELECT u.name, u.email, cl.company_name FROM users u LEFT JOIN clients cl ON cl.user_id=u.id WHERE u.id=$1', [u.id]),
    one(
      `SELECT (SELECT COUNT(*) FROM shortlists WHERE client_user_id=$1) AS shortlisted,
              (SELECT COUNT(*) FROM threads WHERE client_user_id=$1) AS threads,
              (SELECT COUNT(*) FROM threads t WHERE t.client_user_id=$1 AND EXISTS (SELECT 1 FROM messages m WHERE m.thread_id=t.id AND m.sender_side='company' AND m.created_at > COALESCE(t.client_last_read_at,'epoch'))) AS unread,
              (SELECT COUNT(*) FROM messages m JOIN threads t ON t.id=m.thread_id WHERE t.client_user_id=$1 AND m.kind='interview' AND (m.interview->>'scheduledAt')::timestamptz > now()) AS upcoming_interviews,
              (SELECT COUNT(*) FROM reviews WHERE client_user_id=$1 AND status<>'removed') AS reviews,
              (SELECT COUNT(*) FROM review_requests WHERE client_user_id=$1 AND status='open') AS review_requests,
              (SELECT COUNT(*) FROM proposals p JOIN requirements r ON r.id=p.requirement_id WHERE r.client_user_id=$1 AND p.status='sent') AS new_proposals`,
      [u.id],
    ),
  ]);
  res.json({
    profile: { name: profile?.name, email: profile?.email, companyName: profile?.company_name },
    counts: { shortlisted: Number(counts?.shortlisted ?? 0), threads: Number(counts?.threads ?? 0), unread: Number(counts?.unread ?? 0), upcomingInterviews: Number(counts?.upcoming_interviews ?? 0), reviews: Number(counts?.reviews ?? 0), reviewRequests: Number(counts?.review_requests ?? 0), newProposals: Number(counts?.new_proposals ?? 0) },
  });
});

clientRouter.put('/me', async (req, res) => {
  const b = z.object({ name: z.string().trim().min(2).max(100), companyName: z.string().trim().min(2).max(150) }).parse(req.body);
  await q('UPDATE users SET name=$2 WHERE id=$1', [req.user!.id, b.name]);
  await q('INSERT INTO clients(user_id, company_name) VALUES ($1,$2) ON CONFLICT (user_id) DO UPDATE SET company_name=EXCLUDED.company_name', [req.user!.id, b.companyName || null]);
  res.json({ ok: true });
});

/* ---------------- Shortlist (free) ---------------- */

clientRouter.get('/shortlist', async (req, res) => {
  const rows = await q(
    `SELECT d.*, c.id AS c_id, c.name AS c_name, c.slug AS c_slug, c.contact_person AS c_contact, c.rating_avg AS c_rating, c.review_count AS c_reviews, c.verified AS c_verified, s.created_at AS shortlisted_at
       FROM shortlists s JOIN developers d ON d.id=s.developer_id JOIN companies c ON c.id=d.company_id
      WHERE s.client_user_id=$1 ORDER BY s.created_at DESC`,
    [req.user!.id],
  );
  const revealed = await revealedDevelopers(req.user!.id);
  const reqs = await q(`SELECT r.developer_id, r.status, r.outcome, t.id AS thread_id FROM detail_requests r LEFT JOIN threads t ON t.client_user_id=r.client_user_id AND t.developer_id=r.developer_id WHERE r.client_user_id=$1`, [req.user!.id]);
  const statuses = new Map(reqs.map((x) => [x.developer_id as string, x]));
  res.json({
    developers: rows.map((r) => ({
      ...serializeDeveloper('client', r, { id: r.c_id, name: r.c_name, slug: r.c_slug, contact_person: r.c_contact, rating_avg: r.c_rating, review_count: r.c_reviews, verified: r.c_verified }, { isOwner: false, revealed: revealed.has(r.id) }),
      detailStatus: statuses.get(r.id)?.status ?? 'none',
      outcome: statuses.get(r.id)?.outcome ?? null,
      threadId: statuses.get(r.id)?.status === 'approved' ? statuses.get(r.id)?.thread_id ?? null : null,
      available: r.status === 'listed',
      shortlistedAt: r.shortlisted_at,
    })),
  });
});

clientRouter.post('/shortlist/:developerId', async (req, res) => {
  const d = await one(`SELECT id FROM developers WHERE id=$1 AND status='listed'`, [req.params.developerId]);
  if (!d) throw notFound('This developer is not available.');
  await q('INSERT INTO shortlists(client_user_id, developer_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [req.user!.id, d.id]);
  await sendDetailRequest(req.user!.id, d.id);
  await alertDeveloperShortlisted(req.user!.id, d.id).catch((e) => console.error('[alerts] shortlist', e));
  res.status(201).json({ ok: true, detailStatus: await requestStatus(req.user!.id, d.id) });
});

clientRouter.delete('/shortlist/:developerId', async (req, res) => {
  await q('DELETE FROM shortlists WHERE client_user_id=$1 AND developer_id=$2', [req.user!.id, req.params.developerId]);
  await cancelDetailRequest(req.user!.id, String(req.params.developerId));
  res.json({ ok: true });
});

/* ---------------- Shortlist share link (for the client's team) ---------------- */

const shareUrl = (token: string) => `${config.publicSiteUrl}/shared/shortlist/${token}`;

clientRouter.get('/share-link', async (req, res) => {
  const r = await one('SELECT token, created_at FROM shortlist_shares WHERE client_user_id=$1', [req.user!.id]);
  res.json({ link: r ? { url: shareUrl(r.token), createdAt: r.created_at } : null });
});

/** Creates the link, or replaces it with a new one (the old link stops working). */
clientRouter.post('/share-link', async (req, res) => {
  const token = crypto.randomBytes(18).toString('base64url');
  const r = await one(`INSERT INTO shortlist_shares(client_user_id, token) VALUES ($1,$2)
                       ON CONFLICT (client_user_id) DO UPDATE SET token=EXCLUDED.token, created_at=now() RETURNING token, created_at`, [req.user!.id, token]);
  res.status(201).json({ link: { url: shareUrl(r!.token), createdAt: r!.created_at } });
});

clientRouter.delete('/share-link', async (req, res) => {
  await q('DELETE FROM shortlist_shares WHERE client_user_id=$1', [req.user!.id]);
  res.json({ ok: true });
});

/* ---------------- Saved searches and past JDs ---------------- */

clientRouter.get('/searches', async (req, res) => {
  const rows = await q('SELECT id, kind, query, jd_filename, parsed, created_at, alert, last_alerted_at, left(jd_text, 200) AS jd_preview FROM saved_searches WHERE client_user_id=$1 ORDER BY created_at DESC LIMIT 100', [req.user!.id]);
  res.json({ searches: rows.map((r) => ({ id: r.id, kind: r.kind, query: r.query, jdFilename: r.jd_filename, jdPreview: r.jd_preview, parsed: r.parsed, createdAt: r.created_at, alert: r.alert, lastAlertedAt: r.last_alerted_at })) });
});

clientRouter.post('/searches', async (req, res) => {
  const b = z.object({ query: z.string().trim().min(2).max(300), parsed: z.any().optional(), alert: z.boolean().default(false) }).parse(req.body);
  const r = await one(`INSERT INTO saved_searches(client_user_id, kind, query, parsed, alert, last_alerted_at) VALUES ($1,'text',$2,$3,$4, CASE WHEN $4 THEN now() ELSE NULL END) RETURNING id`, [req.user!.id, b.query, JSON.stringify(b.parsed ?? {}), b.alert]);
  res.status(201).json({ id: r!.id });
});

clientRouter.get('/searches/:id', async (req, res) => {
  const r = await one('SELECT * FROM saved_searches WHERE id=$1 AND client_user_id=$2', [req.params.id, req.user!.id]);
  if (!r) throw notFound();
  res.json({ search: { id: r.id, kind: r.kind, query: r.query, jdText: r.jd_text, jdFilename: r.jd_filename, parsed: r.parsed, createdAt: r.created_at } });
});

clientRouter.put('/searches/:id/alert', async (req, res) => {
  const { alert } = z.object({ alert: z.boolean() }).parse(req.body);
  if (!(await toggleAlert(req.user!.id, req.params.id, alert))) throw notFound();
  res.json({ ok: true });
});

clientRouter.delete('/searches/:id', async (req, res) => {
  await q('DELETE FROM saved_searches WHERE id=$1 AND client_user_id=$2', [req.params.id, req.user!.id]);
  res.json({ ok: true });
});

/* ---------------- Compare 2 to 4 developers ---------------- */

clientRouter.get('/compare', async (req, res) => {
  const ids = String(req.query.ids ?? '').split(',').map((x) => x.trim()).filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 4);
  if (ids.length < 2) throw badRequest('Pick at least two developers to compare.');
  const rows = await q(`SELECT d.*, c.id AS c_id, c.name AS c_name, c.slug AS c_slug, c.contact_person AS c_contact, c.rating_avg AS c_rating, c.review_count AS c_reviews, c.verified AS c_verified, c.featured_until AS c_featured_until, (SELECT 1 FROM shortlists s WHERE s.client_user_id=$2 AND s.developer_id=d.id) AS shortlisted
                          FROM developers d JOIN companies c ON c.id=d.company_id WHERE d.id = ANY($1::uuid[]) AND d.status<>'removed'`, [ids, req.user!.id]);
  const ordered = ids.map((id) => rows.find((r) => r.id === id)).filter(Boolean) as any[];
  const revealedCompare = await revealedDevelopers(req.user!.id);
  res.json({ developers: ordered.map((r) => ({ ...serializeDeveloper('client', r, { id: r.c_id, name: r.c_name, slug: r.c_slug, contact_person: r.c_contact, rating_avg: r.c_rating, review_count: r.c_reviews, verified: r.c_verified, featured_until: r.c_featured_until }, { isOwner: false, revealed: revealedCompare.has(r.id) }), shortlisted: !!r.shortlisted, available: r.status === 'listed' })) });
});

/* ---------------- Requirements and proposals ---------------- */

const requirementSchema = z.object({
  title: z.string().trim().min(5).max(150),
  description: z.string().trim().min(30).max(5000),
  skills: z.array(z.string().trim().min(1).max(60)).min(1).max(15),
  minYears: z.number().int().min(0).max(30).default(0),
  budgetPaise: z.number().int().min(0).max(100000000000).optional().nullable(),
  budgetUnit: z.enum(['month', 'hour']).default('month'),
  engagement: z.enum(['full-time', 'part-time', 'both']).default('full-time'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  durationMonths: z.number().int().min(1).max(60).optional().nullable(),
});

function shapeRequirement(r: any) {
  return { id: r.id, title: r.title, description: r.description, skills: r.skills, minYears: r.min_years, budgetPaise: r.budget_paise, budgetUnit: r.budget_unit, engagement: r.engagement, startDate: r.start_date, durationMonths: r.duration_months, status: r.status, createdAt: r.created_at, closedAt: r.closed_at, alerts: r.alerts !== false, proposalCount: Number(r.proposal_count ?? 0), newProposals: Number(r.new_proposals ?? 0) };
}

clientRouter.get('/requirements', async (req, res) => {
  const rows = await q(`SELECT r.*, (SELECT COUNT(*) FROM proposals p WHERE p.requirement_id=r.id) AS proposal_count, (SELECT COUNT(*) FROM proposals p WHERE p.requirement_id=r.id AND p.status='sent') AS new_proposals FROM requirements r WHERE r.client_user_id=$1 ORDER BY (r.status='open') DESC, r.created_at DESC`, [req.user!.id]);
  res.json({ requirements: rows.map(shapeRequirement) });
});

clientRouter.post('/requirements', async (req, res) => {
  const b = requirementSchema.parse(req.body);
  const ids: number[] = []; const names: string[] = [];
  for (const name of b.skills) { const r = await resolveSkill(name); if (r && !ids.includes(r.id)) { ids.push(r.id); names.push(r.name); } else if (!r) names.push(name); }
  const r = await one(`INSERT INTO requirements(client_user_id, title, description, skills, skill_ids, min_years, budget_paise, budget_unit, engagement, start_date, duration_months) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, [req.user!.id, maskContactDetails(b.title), maskContactDetails(b.description), names, ids, b.minYears, b.budgetPaise ?? null, b.budgetUnit, b.engagement, b.startDate ?? null, b.durationMonths ?? null]);
  // Tell matching companies (one email per company, owner only).
  const companies = await q(`SELECT DISTINCT c.id, c.name, u.name AS owner_name, u.email FROM companies c JOIN users u ON u.id=c.owner_user_id JOIN developers d ON d.company_id=c.id WHERE c.status='approved' AND d.status='listed' AND d.skill_ids && $1::int[] LIMIT 50`, [ids]);
  for (const c of companies) sendLater('requirement_posted', c.email, { name: c.owner_name, companyName: c.name, title: b.title, skills: names.join(', '), url: `${config.publicSiteUrl}/company/requirements` });
  res.status(201).json({ id: r!.id, notifiedCompanies: companies.length });
});

clientRouter.get('/requirements/:id', async (req, res) => {
  const r = await one('SELECT * FROM requirements WHERE id=$1 AND client_user_id=$2', [req.params.id, req.user!.id]);
  if (!r) throw notFound();
  const proposals = await q(
    `SELECT p.*, d.name AS developer_name, d.role_title, d.exp_months, d.skills AS dev_skills, d.status AS dev_status, d.verified AS dev_verified, c.name AS company_name, c.slug AS company_slug, c.rating_avg, c.review_count, c.verified AS company_verified,
            (SELECT id FROM threads t WHERE t.client_user_id=$2 AND t.developer_id=p.developer_id) AS thread_id
       FROM proposals p JOIN developers d ON d.id=p.developer_id JOIN companies c ON c.id=p.company_id WHERE p.requirement_id=$1 ORDER BY (p.status='shortlisted') DESC, p.created_at DESC`,
    [r.id, req.user!.id],
  );
  res.json({
    requirement: shapeRequirement(r),
    proposals: proposals.map((p) => ({ id: p.id, status: p.status, message: p.message, ratePaise: p.rate_paise, rateUnit: p.rate_unit, availableFrom: p.available_from, createdAt: p.created_at, threadId: p.thread_id,
      developer: { id: p.developer_id, name: p.developer_name, roleTitle: p.role_title, expMonths: p.exp_months, skills: (p.dev_skills ?? []).map((s: any) => ({ name: s.name, years: s.years })), listed: p.dev_status === 'listed', verified: p.dev_verified },
      company: { name: p.company_name, slug: p.company_slug, ratingAvg: Number(p.rating_avg), reviewCount: p.review_count, verified: p.company_verified } })),
  });
});

clientRouter.post('/requirements/:id/close', async (req, res) => {
  const r = await one(`UPDATE requirements SET status='closed', closed_at=now() WHERE id=$1 AND client_user_id=$2 RETURNING id`, [req.params.id, req.user!.id]);
  if (!r) throw notFound();
  res.json({ ok: true });
});

/** Email me when a new matching developer is listed (on by default). */
clientRouter.post('/requirements/:id/alerts', async (req, res) => {
  const { on } = z.object({ on: z.boolean() }).parse(req.body);
  const r = await one(`UPDATE requirements SET alerts=$3, last_alerted_at = CASE WHEN $3 THEN now() ELSE last_alerted_at END WHERE id=$1 AND client_user_id=$2 RETURNING id`, [req.params.id, req.user!.id, on]);
  if (!r) throw notFound();
  res.json({ ok: true, on });
});

clientRouter.post('/requirements/:id/reopen', async (req, res) => {
  const r = await one(`UPDATE requirements SET status='open', closed_at=NULL WHERE id=$1 AND client_user_id=$2 RETURNING id`, [req.params.id, req.user!.id]);
  if (!r) throw notFound();
  res.json({ ok: true });
});

clientRouter.post('/proposals/:id/status', async (req, res) => {
  const { status } = z.object({ status: z.enum(['shortlisted', 'declined', 'sent']) }).parse(req.body);
  const p = await one(`UPDATE proposals p SET status=$3 FROM requirements r WHERE p.id=$1 AND r.id=p.requirement_id AND r.client_user_id=$2 RETURNING p.developer_id`, [req.params.id, req.user!.id, status]);
  if (!p) throw notFound();
  if (status === 'shortlisted') {
    await q('INSERT INTO shortlists(client_user_id, developer_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [req.user!.id, p.developer_id]);
    await sendDetailRequest(req.user!.id, p.developer_id).catch(() => undefined);
    await alertDeveloperShortlisted(req.user!.id, p.developer_id).catch((e) => console.error('[alerts] shortlist', e));
  }
  res.json({ ok: true });
});

/** Opens (or finds) the chat with the company about a proposed developer. */
clientRouter.post('/proposals/:id/chat', async (req, res) => {
  const p = await one(`SELECT p.developer_id FROM proposals p JOIN requirements r ON r.id=p.requirement_id WHERE p.id=$1 AND r.client_user_id=$2`, [req.params.id, req.user!.id]);
  if (!p) throw notFound();
  if ((await requestStatus(req.user!.id, p.developer_id)) !== 'approved') {
    // The chat opens once the company accepts the shortlist, so shortlist the developer for the client.
    await q('INSERT INTO shortlists(client_user_id, developer_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [req.user!.id, p.developer_id]);
    await sendDetailRequest(req.user!.id, p.developer_id);
    await alertDeveloperShortlisted(req.user!.id, p.developer_id).catch((e) => console.error('[alerts] shortlist', e));
    return res.json({ threadId: null, shortlisted: true });
  }
  const t = await openThread(req.user!, p.developer_id);
  res.json({ threadId: t.id });
});

/* ---------------- Reviews: only after a real chat ---------------- */

clientRouter.get('/reviews', async (req, res) => {
  const rows = await q(`SELECT r.id, r.rating, r.title, r.body, r.status, r.created_at, c.name AS company_name, c.slug FROM reviews r JOIN companies c ON c.id=r.company_id WHERE r.client_user_id=$1 AND r.status<>'removed' ORDER BY r.created_at DESC`, [req.user!.id]);
  res.json({ reviews: rows.map((r) => ({ id: r.id, rating: r.rating, title: r.title, body: r.body, status: r.status, createdAt: r.created_at, companyName: r.company_name, companySlug: r.slug })) });
});

/** Companies the client has really talked to and not reviewed yet: they can write a review straight away. */
clientRouter.get('/reviewable', async (req, res) => {
  const rows = await q(
    `SELECT DISTINCT ON (c.id) c.id, c.name, c.slug, d.name AS developer_name
       FROM threads t JOIN companies c ON c.id=t.company_id JOIN developers d ON d.id=t.developer_id
      WHERE t.client_user_id=$1 AND t.client_messages > 0 AND t.company_messages > 0
        AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.company_id=c.id AND r.client_user_id=$1)
      ORDER BY c.id, t.last_message_at DESC`,
    [req.user!.id],
  );
  res.json({ companies: rows.map((r) => ({ id: r.id, name: r.name, slug: r.slug, developerName: r.developer_name })) });
});

clientRouter.get('/reviews/can-review/:companyId', async (req, res) => {
  const ok = await realChatExists(req.user!.id, req.params.companyId);
  const existing = await one('SELECT id FROM reviews WHERE client_user_id=$1 AND company_id=$2', [req.user!.id, req.params.companyId]);
  res.json({ canReview: ok && !existing, alreadyReviewed: !!existing });
});

async function realChatExists(clientUserId: string, companyId: string) {
  const r = await one(
    `SELECT 1 FROM threads t WHERE t.client_user_id=$1 AND t.company_id=$2 AND t.client_messages > 0 AND t.company_messages > 0 LIMIT 1`,
    [clientUserId, companyId],
  );
  return !!r;
}

clientRouter.post('/reviews', async (req, res) => {
  const b = z.object({ companyId: z.uuid(), rating: z.number().int().min(1).max(5), title: z.string().trim().max(120).optional(), body: z.string().trim().min(20).max(2000) }).parse(req.body);
  if (!(await realChatExists(req.user!.id, b.companyId))) throw forbidden('You can review a company after you have exchanged messages with it.');
  const thread = await one(`SELECT id FROM threads WHERE client_user_id=$1 AND company_id=$2 AND client_messages > 0 AND company_messages > 0 ORDER BY last_message_at DESC LIMIT 1`, [req.user!.id, b.companyId]);
  const existing = await one('SELECT id FROM reviews WHERE client_user_id=$1 AND company_id=$2', [req.user!.id, b.companyId]);
  if (existing) throw badRequest('You have already reviewed this company.');
  await q(`INSERT INTO reviews(company_id, client_user_id, thread_id, rating, title, body) VALUES ($1,$2,$3,$4,$5,$6)`, [b.companyId, req.user!.id, thread!.id, b.rating, b.title ? maskContactDetails(b.title) : null, maskContactDetails(b.body)]);
  const co = await one('SELECT c.name, u.name AS owner_name, u.email FROM companies c JOIN users u ON u.id=c.owner_user_id WHERE c.id=$1', [b.companyId]);
  if (co) sendLater('review_received', co.email, { name: co.owner_name, companyName: co.name, rating: b.rating });
  notifyCompany(b.companyId, { kind: 'review_received', title: `New ${b.rating}-star review`, body: 'It goes live after a quick check by our team.', url: '/company/reviews' });
  await recomputeCompany(b.companyId);
  res.status(201).json({ ok: true, status: 'pending', message: 'Thank you. Your review will go live shortly, after a quick check by our team.' });
});

/* ---------------- Review requests from companies ---------------- */

clientRouter.get('/review-requests', async (req, res) => {
  const rows = await q(
    `SELECT rr.id, rr.company_id, rr.created_at, rr.kind, c.name AS company_name, c.slug, d.name AS developer_name,
            (SELECT dr.outcome_at FROM detail_requests dr WHERE dr.client_user_id=rr.client_user_id AND dr.developer_id=rr.developer_id AND dr.outcome='hired') AS hired_at
       FROM review_requests rr JOIN companies c ON c.id=rr.company_id JOIN developers d ON d.id=rr.developer_id
      WHERE rr.client_user_id=$1 AND rr.status='open' ORDER BY rr.created_at DESC`,
    [req.user!.id],
  );
  res.json({ requests: rows.map((r) => ({ id: r.id, kind: r.kind, companyName: r.company_name, companySlug: r.slug, developerName: r.developer_name, hiredAt: r.hired_at, createdAt: r.created_at })) });
});

/** Answering a request saves the review as pending: like every review, it goes live after the admin approves it. */
clientRouter.post('/review-requests/:id/review', async (req, res) => {
  const b = z.object({ rating: z.number().int().min(1).max(5), title: z.string().trim().max(120).optional(), body: z.string().trim().min(10, 'Write at least a few words').max(2000) }).parse(req.body);
  const rr = await one(`SELECT * FROM review_requests WHERE id=$1 AND client_user_id=$2 AND status='open'`, [req.params.id, req.user!.id]);
  if (!rr) throw notFound('This review request is no longer open.');
  if (await one(`SELECT 1 FROM reviews WHERE company_id=$1 AND client_user_id=$2`, [rr.company_id, req.user!.id])) throw badRequest('You have already reviewed this company.');
  await tx(async (c) => {
    await c.query(
      `INSERT INTO reviews(company_id, client_user_id, thread_id, rating, title, body, status, request_id) VALUES ($1,$2,$3,$4,$5,$6,'pending',$7)`,
      [rr.company_id, req.user!.id, rr.thread_id, b.rating, b.title ? maskContactDetails(b.title) : null, maskContactDetails(b.body), rr.id],
    );
    await c.query(`UPDATE review_requests SET status='done', completed_at=now() WHERE id=$1`, [rr.id]);
  });
  const co = await one('SELECT c.name, u.name AS owner_name, u.email FROM companies c JOIN users u ON u.id=c.owner_user_id WHERE c.id=$1', [rr.company_id]);
  if (co) sendLater('review_received', co.email, { name: co.owner_name, companyName: co.name, rating: b.rating });
  notifyCompany(rr.company_id, { kind: 'review_received', title: `New ${b.rating}-star review`, body: 'It goes live after a quick check by our team.', url: '/company/reviews' });
  res.status(201).json({ ok: true, status: 'pending', message: 'Thank you. Your review will go live shortly, after a quick check by our team.' });
});

clientRouter.post('/reviews/:id/report', async (req, res) => {
  const { reason } = z.object({ reason: z.string().trim().min(5).max(500) }).parse(req.body);
  const r = await one(`SELECT id FROM reviews WHERE id=$1 AND status='approved'`, [req.params.id]);
  if (!r) throw notFound();
  await q('INSERT INTO review_reports(review_id, reporter_user_id, reason) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [r.id, req.user!.id, reason]);
  res.status(201).json({ ok: true });
});

/* ---------------- Hire or not hire (after the company has opened the chat) ---------------- */

/** What the client pays to hire (set by the admin; 0 = no charge). */
clientRouter.get('/hire/:developerId', async (req, res) => {
  const qte = await hireQuote(req.user!.id, String(req.params.developerId));
  res.json({ amountPaise: qte.amountPaise, totalPaise: qte.totalPaise, gstPercent: qte.gstPercent, waived: qte.waiver?.kind ?? null });
});

clientRouter.post('/hire/:developerId/order', async (req, res) => {
  const developerId = String(req.params.developerId);
  const d = await one(`SELECT id FROM developers WHERE id=$1 AND status='listed'`, [developerId]);
  if (!d) throw notFound('This developer is not available.');
  const qte = await hireQuote(req.user!.id, developerId);
  if (qte.totalPaise <= 0) {
    await completeHire(req.user!.id, developerId, qte.waiver);
    return res.json({ ok: true, hired: true });
  }
  const u = await one('SELECT name, email FROM users WHERE id=$1', [req.user!.id]);
  const o = await createClientHireOrder(req.user!.id, developerId, qte.request.id);
  res.status(201).json({
    order: { id: o.id, razorpayOrderId: o.razorpay_order_id, amountPaise: o.amount_paise, currency: o.currency },
    checkout: { keyId: razorpay.keyId, mock: razorpay.mock, name: u?.name, email: u?.email },
  });
});

clientRouter.post('/hire/:developerId/not-hiring', async (req, res) => {
  const b = z.object({ note: z.string().trim().max(500).optional() }).parse(req.body ?? {});
  await clientNotHiring(req.user!.id, String(req.params.developerId), b.note ? maskContactDetails(b.note) : undefined);
  res.json({ ok: true });
});

/* ---------------- 48-hour replacement guarantee ---------------- */

clientRouter.post('/replacement/:developerId', async (req, res) => {
  const b = z.object({ reason: z.enum(['left', 'not_joined', 'not_a_fit']), note: z.string().trim().max(500).optional() }).parse(req.body ?? {});
  const claim = await askReplacement(req.user!.id, String(req.params.developerId), b.reason, b.note ? maskContactDetails(b.note) : undefined);
  res.status(201).json({ claim });
});

/* ---------------- Screening (behind an admin switch; the button is hidden while it is OFF) ---------------- */

clientRouter.get('/screening', async (req, res) => {
  const b = await getBilling();
  const rows = await q(
    `SELECT s.id, s.status, s.focus, s.video_url, s.questions, s.created_at, s.completed_at, d.id AS developer_id, d.name AS developer_name, d.role_title
       FROM screenings s JOIN developers d ON d.id=s.developer_id WHERE s.client_user_id=$1 AND s.status<>'awaiting_payment' ORDER BY s.created_at DESC LIMIT 100`,
    [req.user!.id],
  );
  res.json({
    enabled: !!b.screeningEnabled, pricePaise: b.screeningPricePaise ?? 0,
    screenings: rows.map((r) => ({ id: r.id, status: r.status, focus: r.focus, videoUrl: r.video_url, questions: r.questions, createdAt: r.created_at, completedAt: r.completed_at, developerId: r.developer_id, developerName: r.developer_name, roleTitle: r.role_title })),
  });
});

clientRouter.post('/screening/:developerId/order', async (req, res) => {
  const b = await getBilling();
  if (!b.screeningEnabled) throw forbidden('Screening is not available right now.');
  const body = z.object({ focus: z.string().trim().max(1000).optional() }).parse(req.body ?? {});
  const d = await one(`SELECT id FROM developers WHERE id=$1 AND status='listed'`, [req.params.developerId]);
  if (!d) throw notFound('This developer is not available.');
  const u = await one('SELECT name, email FROM users WHERE id=$1', [req.user!.id]);
  const o = await createScreeningOrder(req.user!.id, d.id, body.focus || null);
  res.status(201).json({
    order: { id: o.id, razorpayOrderId: o.razorpay_order_id, amountPaise: o.amount_paise, currency: o.currency },
    checkout: { keyId: razorpay.keyId, mock: razorpay.mock, name: u?.name, email: u?.email },
  });
});

/* ---------------- Invoices (hire fee, screening) ---------------- */

clientRouter.get('/invoices', async (req, res) => {
  const uid = req.user!.id;
  const [rows, d] = await Promise.all([
    q(`SELECT i.id, i.number, i.amount_paise, i.issued_at, o.purpose FROM invoices i JOIN orders o ON o.id=i.order_id WHERE i.client_user_id=$1 AND i.company_id IS NULL ORDER BY i.issued_at DESC LIMIT 100`, [uid]),
    one('SELECT gstin, billing_address, billing_state FROM clients WHERE user_id=$1', [uid]),
  ]);
  res.json({
    invoices: rows.map((i) => ({ id: i.id, number: i.number, amountPaise: i.amount_paise, issuedAt: i.issued_at, purpose: i.purpose })),
    billingDetails: { gstin: d?.gstin ?? '', billingAddress: d?.billing_address ?? '', billingState: d?.billing_state ?? '' },
  });
});

clientRouter.get('/invoices/:id', async (req, res) => {
  res.json({ invoice: await loadInvoice(String(req.params.id), { clientUserId: req.user!.id }) });
});

clientRouter.get('/invoices/:id/pdf', async (req, res) => {
  await sendPdf(res, await loadInvoice(String(req.params.id), { clientUserId: req.user!.id }), req.query.view === '1');
});

clientRouter.post('/invoices/:id/email', async (req, res) => {
  const v = await loadInvoice(String(req.params.id), { clientUserId: req.user!.id });
  await emailInvoice(v, req.user!.email, req.user!.name);
  res.json({ ok: true, sentTo: req.user!.email });
});

clientRouter.put('/billing-details', async (req, res) => {
  const d = parseBillingDetails(req.body);
  await q(
    `INSERT INTO clients(user_id, gstin, billing_address, billing_state) VALUES ($1,$2,$3,$4)
     ON CONFLICT (user_id) DO UPDATE SET gstin=EXCLUDED.gstin, billing_address=EXCLUDED.billing_address, billing_state=EXCLUDED.billing_state`,
    [req.user!.id, d.gstin, d.billingAddress, d.billingState],
  );
  res.json(d);
});
