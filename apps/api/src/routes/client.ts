import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../lib/auth';
import { one, q } from '../lib/db';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { getBilling } from '../lib/settings';
import { sendLater } from '../lib/email';
import { serializeDeveloper } from '../services/developers';
import { createClientHireOrder } from '../services/billing';
import { razorpay } from '../services/razorpay';
import { recomputeCompany } from '../services/company';
import { maskContactDetails } from '@benchhire/shared';

export const clientRouter = Router();

/** Full developer profile: client login required. Company contact details are never included. */
clientRouter.get('/developers/:id', async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Sign in as a client to see the full profile.', code: 'login_required' });
  const d = await one(`SELECT d.*, c.status AS company_status FROM developers d JOIN companies c ON c.id=d.company_id WHERE d.id=$1`, [req.params.id]);
  if (!d || d.status === 'removed') throw notFound('This developer is no longer listed.');
  if (req.user.role === 'company') {
    if (req.user.companyId !== d.company_id) throw forbidden('Sign in as a client to view developer profiles.');
  } else if (req.user.role === 'client' && (d.status !== 'listed' || d.company_status !== 'approved')) {
    throw notFound('This developer is no longer listed.');
  }
  const company = await one('SELECT * FROM companies WHERE id=$1', [d.company_id]);
  const isOwner = req.user.role === 'company' && req.user.companyId === d.company_id;
  const [shortlisted, thread, billing] = await Promise.all([
    req.user.role === 'client' ? one('SELECT 1 FROM shortlists WHERE client_user_id=$1 AND developer_id=$2', [req.user.id, d.id]) : null,
    req.user.role === 'client' ? one('SELECT id FROM threads WHERE client_user_id=$1 AND developer_id=$2', [req.user.id, d.id]) : null,
    getBilling(),
  ]);
  res.json({
    developer: serializeDeveloper(req.user.role, d, company, { isOwner }),
    shortlisted: !!shortlisted,
    threadId: thread?.id ?? null,
    hireCharge: billing.clientHireChargeEnabled ? { amountPaise: billing.clientHireChargePaise } : null,
  });
});

clientRouter.use(requireRole('client'));

clientRouter.get('/me', async (req, res) => {
  const u = req.user!;
  const [profile, counts] = await Promise.all([
    one('SELECT u.name, u.email, u.phone, cl.company_name FROM users u LEFT JOIN clients cl ON cl.user_id=u.id WHERE u.id=$1', [u.id]),
    one(
      `SELECT (SELECT COUNT(*) FROM shortlists WHERE client_user_id=$1) AS shortlisted,
              (SELECT COUNT(*) FROM threads WHERE client_user_id=$1) AS threads,
              (SELECT COUNT(*) FROM threads t WHERE t.client_user_id=$1 AND EXISTS (SELECT 1 FROM messages m WHERE m.thread_id=t.id AND m.sender_side='company' AND m.created_at > COALESCE(t.client_last_read_at,'epoch'))) AS unread,
              (SELECT COUNT(*) FROM messages m JOIN threads t ON t.id=m.thread_id WHERE t.client_user_id=$1 AND m.kind='interview' AND (m.interview->>'scheduledAt')::timestamptz > now()) AS upcoming_interviews,
              (SELECT COUNT(*) FROM reviews WHERE client_user_id=$1 AND status<>'removed') AS reviews`,
      [u.id],
    ),
  ]);
  res.json({
    profile: { name: profile?.name, email: profile?.email, phone: profile?.phone, companyName: profile?.company_name },
    counts: { shortlisted: Number(counts?.shortlisted ?? 0), threads: Number(counts?.threads ?? 0), unread: Number(counts?.unread ?? 0), upcomingInterviews: Number(counts?.upcoming_interviews ?? 0), reviews: Number(counts?.reviews ?? 0) },
  });
});

clientRouter.put('/me', async (req, res) => {
  const b = z.object({ name: z.string().trim().min(2).max(100), phone: z.string().trim().min(8).max(20), companyName: z.string().trim().max(150).optional().nullable() }).parse(req.body);
  await q('UPDATE users SET name=$2, phone=$3 WHERE id=$1', [req.user!.id, b.name, b.phone]);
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
  res.json({
    developers: rows.map((r) => ({
      ...serializeDeveloper('client', r, { id: r.c_id, name: r.c_name, slug: r.c_slug, contact_person: r.c_contact, rating_avg: r.c_rating, review_count: r.c_reviews, verified: r.c_verified }, { isOwner: false }),
      available: r.status === 'listed',
      shortlistedAt: r.shortlisted_at,
    })),
  });
});

clientRouter.post('/shortlist/:developerId', async (req, res) => {
  const d = await one(`SELECT id FROM developers WHERE id=$1 AND status='listed'`, [req.params.developerId]);
  if (!d) throw notFound('This developer is not available.');
  await q('INSERT INTO shortlists(client_user_id, developer_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [req.user!.id, d.id]);
  res.status(201).json({ ok: true });
});

clientRouter.delete('/shortlist/:developerId', async (req, res) => {
  await q('DELETE FROM shortlists WHERE client_user_id=$1 AND developer_id=$2', [req.user!.id, req.params.developerId]);
  res.json({ ok: true });
});

/* ---------------- Saved searches and past JDs ---------------- */

clientRouter.get('/searches', async (req, res) => {
  const rows = await q('SELECT id, kind, query, jd_filename, parsed, created_at, left(jd_text, 200) AS jd_preview FROM saved_searches WHERE client_user_id=$1 ORDER BY created_at DESC LIMIT 100', [req.user!.id]);
  res.json({ searches: rows.map((r) => ({ id: r.id, kind: r.kind, query: r.query, jdFilename: r.jd_filename, jdPreview: r.jd_preview, parsed: r.parsed, createdAt: r.created_at })) });
});

clientRouter.post('/searches', async (req, res) => {
  const b = z.object({ query: z.string().trim().min(2).max(300), parsed: z.any().optional() }).parse(req.body);
  const r = await one(`INSERT INTO saved_searches(client_user_id, kind, query, parsed) VALUES ($1,'text',$2,$3) RETURNING id`, [req.user!.id, b.query, JSON.stringify(b.parsed ?? {})]);
  res.status(201).json({ id: r!.id });
});

clientRouter.get('/searches/:id', async (req, res) => {
  const r = await one('SELECT * FROM saved_searches WHERE id=$1 AND client_user_id=$2', [req.params.id, req.user!.id]);
  if (!r) throw notFound();
  res.json({ search: { id: r.id, kind: r.kind, query: r.query, jdText: r.jd_text, jdFilename: r.jd_filename, parsed: r.parsed, createdAt: r.created_at } });
});

clientRouter.delete('/searches/:id', async (req, res) => {
  await q('DELETE FROM saved_searches WHERE id=$1 AND client_user_id=$2', [req.params.id, req.user!.id]);
  res.json({ ok: true });
});

/* ---------------- Reviews: only after a real chat ---------------- */

clientRouter.get('/reviews', async (req, res) => {
  const rows = await q(`SELECT r.id, r.rating, r.title, r.body, r.status, r.created_at, c.name AS company_name, c.slug FROM reviews r JOIN companies c ON c.id=r.company_id WHERE r.client_user_id=$1 AND r.status<>'removed' ORDER BY r.created_at DESC`, [req.user!.id]);
  res.json({ reviews: rows.map((r) => ({ id: r.id, rating: r.rating, title: r.title, body: r.body, status: r.status, createdAt: r.created_at, companyName: r.company_name, companySlug: r.slug })) });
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
  await recomputeCompany(b.companyId);
  res.status(201).json({ ok: true, status: 'pending' });
});

clientRouter.post('/reviews/:id/report', async (req, res) => {
  const { reason } = z.object({ reason: z.string().trim().min(5).max(500) }).parse(req.body);
  const r = await one(`SELECT id FROM reviews WHERE id=$1 AND status='approved'`, [req.params.id]);
  if (!r) throw notFound();
  await q('INSERT INTO review_reports(review_id, reporter_user_id, reason) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [r.id, req.user!.id, reason]);
  res.status(201).json({ ok: true });
});

/* ---------------- Hire charge (behind admin feature flag, OFF by default) ---------------- */

clientRouter.post('/hire/:developerId/order', async (req, res) => {
  const b = await getBilling();
  if (!b.clientHireChargeEnabled) throw forbidden('Hiring is arranged directly with the company. There is no charge for clients.');
  const d = await one(`SELECT id FROM developers WHERE id=$1 AND status='listed'`, [req.params.developerId]);
  if (!d) throw notFound('This developer is not available.');
  const u = await one('SELECT name, email, phone FROM users WHERE id=$1', [req.user!.id]);
  const o = await createClientHireOrder(req.user!.id, d.id);
  res.status(201).json({
    order: { id: o.id, razorpayOrderId: o.razorpay_order_id, amountPaise: o.amount_paise, currency: o.currency },
    checkout: { keyId: razorpay.keyId, mock: razorpay.mock, name: u?.name, email: u?.email, contact: u?.phone },
  });
});
