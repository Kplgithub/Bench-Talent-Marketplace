import { Router } from 'express';
import { interviewHoursSchema } from '../services/interviews';
import multer from 'multer';
import path from 'node:path';
import { z } from 'zod';
import { companyRoleCan, COMPANY_ROLE_LABELS, type CompanyArea, checkWorkEmail, CIN_ERROR, GSTIN_ERROR, isValidCin, isValidGstin, normalizeRegNumber, domainMatchesCompany, emailDomain, linkMatchesPlatform, REVIEW_PLATFORM_KEYS, reviewPlatform } from '@benchhire/shared';
import { recomputeReviewTotals, serializeSource, SOURCE_STALE_DAYS } from '../services/review-sources';
import { unzipSync, strFromU8 } from 'fflate';
import { companyIdOf, requireRole } from '../lib/auth';
import { one, q, tx } from '../lib/db';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { deleteFile, getFile, MIME, newKey, putFile, sendVideo, sniff, sniffVideo } from '../lib/storage';
import { companyReplacements, offerReplacement } from '../services/guarantee';
import { sendLater } from '../lib/email';
import { peid } from '../services/peid';
import { allSkills, invalidateSkills, resolveSkill } from '../services/skills';
import { devForOwner, refreshSearchVector } from '../services/developers';
import { developerComplete, recomputeCompany } from '../services/company';
import { createSlotOrder, listDeveloper, markHired, slotSummary } from '../services/billing';
import { decline as declineRequest, getForCompany as getDetailRequest, listForCompany as listDetailRequests } from '../services/requests';
import { createUnlockOrder, unlockAmount } from '../services/unlock';
import { getBilling } from '../lib/settings';
import { razorpay } from '../services/razorpay';
import { companyAnalytics, recordEvent } from '../services/events';
import { createDeveloperFeaturedOrder, createFeaturedOrder, createVerificationOrder } from '../services/billing';
import { notifyUser } from '../services/notifications';
import { emailInvoice, loadInvoice, parseBillingDetails, sendPdf } from '../services/invoice';
import { config } from '../config';
import crypto from 'node:crypto';
import { hashPassword } from '../lib/auth';

export const companyRouter = Router();
companyRouter.use(requireRole('company'));

/** Which part of the company area a request belongs to, so team roles (owner, manager, hr) can be enforced here and not only in the menu. */
function areaOf(method: string, path: string): CompanyArea | null {
  if (path.startsWith('/team')) return 'team';
  if (path.startsWith('/analytics')) return 'analytics';
  if (path.startsWith('/reviews') || path.startsWith('/review-requests') || path.startsWith('/review-sources')) return 'reviews';
  if (path.startsWith('/verification') || (path.startsWith('/me') && method !== 'GET')) return 'profile';
  if (path.startsWith('/requirements')) return 'requirements';
  if (path.startsWith('/requests')) return 'requests';
  if (path.startsWith('/developers') || path.startsWith('/peid')) return 'developers';
  // GET /billing is read by the overview and profile pages too; paying is open to every role.
  if (path.startsWith('/billing') && method !== 'GET') return 'billing';
  return null;
}

companyRouter.use((req, _res, next) => {
  const area = areaOf(req.method, req.path);
  if (area && !companyRoleCan(req.user?.companyRole ?? 'owner', area)) return next(forbidden('Your team role does not include this. Ask your account owner.'));
  next();
});

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });
/** Intro videos are bigger than documents: up to 50 MB. */
export const VIDEO_MAX_MB = 50;
const videoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: VIDEO_MAX_MB * 1024 * 1024 } });

/* ---------------- Profile ---------------- */

async function loadCompany(id: string) {
  const c = await one('SELECT * FROM companies WHERE id=$1', [id]);
  if (!c) throw notFound();
  return c;
}

function ownCompany(c: any) {
  return {
    id: c.id, name: c.name, slug: c.slug, contactPerson: c.contact_person, workEmail: c.work_email, linkedinUrl: c.linkedin_url,
    hasLogo: !!c.logo_key, about: c.about, website: c.website, location: c.location, teamSize: c.team_size, technologies: c.technologies,
    services: c.services ?? [], industries: c.industries ?? [],
    yearsInBusiness: c.years_in_business, foundedYear: c.founded_year ?? null, status: c.status, verified: c.verified, completeness: c.completeness,
    verification: { paid: !!c.verification_paid_at, status: c.verification_status, docName: c.verification_doc_name, note: c.verification_note, submittedAt: c.verification_submitted_at, gstNumber: c.gst_number ?? null, cinNumber: c.cin_number ?? null },
    featuredUntil: c.featured_until && new Date(c.featured_until).getTime() > Date.now() ? c.featured_until : null,
    ratingAvg: Number(c.rating_avg), reviewCount: c.review_count, createdAt: c.created_at, approvedAt: c.approved_at,
  };
}

companyRouter.get('/me', async (req, res) => {
  const id = companyIdOf(req);
  const [c, slots, counts, unread] = await Promise.all([
    loadCompany(id),
    slotSummary(id),
    one(`SELECT COUNT(*) FILTER (WHERE status='listed') AS listed, COUNT(*) FILTER (WHERE status='hired') AS hired, COUNT(*) FILTER (WHERE status IN ('draft','hidden')) AS unlisted FROM developers WHERE company_id=$1 AND status<>'removed'`, [id]),
    one(`SELECT COUNT(*) AS n FROM threads t WHERE t.company_id=$1 AND t.last_message_at > COALESCE(t.company_last_read_at, 'epoch') AND EXISTS (SELECT 1 FROM messages m WHERE m.thread_id=t.id AND m.sender_side='client' AND m.created_at > COALESCE(t.company_last_read_at,'epoch'))`, [id]),
  ]);
  const [openOffers, openReqs, ev, sl] = await Promise.all([
    one(`SELECT COUNT(*) AS n FROM offers WHERE company_id=$1 AND status='sent'`, [id]),
    one(`SELECT COUNT(*) AS n FROM requirements r WHERE r.status='open' AND EXISTS (SELECT 1 FROM developers d WHERE d.company_id=$1 AND d.status='listed' AND d.skill_ids && r.skill_ids) AND NOT EXISTS (SELECT 1 FROM proposals p WHERE p.requirement_id=r.id AND p.company_id=$1)`, [id]),
    // Dashboard numbers for the last 30 days.
    one(`SELECT COUNT(*) FILTER (WHERE kind='profile_view') AS views, COUNT(*) FILTER (WHERE kind='search_appearance') AS matches FROM company_events WHERE company_id=$1 AND created_at > now() - interval '30 days'`, [id]),
    one(`SELECT COUNT(*) FILTER (WHERE s.created_at > now() - interval '30 days') AS recent, COUNT(*) AS total FROM shortlists s JOIN developers d ON d.id=s.developer_id WHERE d.company_id=$1`, [id]),
  ]);
  const stats30 = { profileViews: Number(ev?.views ?? 0), searchMatches: Number(ev?.matches ?? 0), shortlisted: Number(sl?.recent ?? 0), shortlistedTotal: Number(sl?.total ?? 0) };
  res.json({ company: ownCompany(c), slots, developers: { listed: Number(counts?.listed ?? 0), hired: Number(counts?.hired ?? 0), unlisted: Number(counts?.unlisted ?? 0) }, pendingRequests: Number((await one(`SELECT COUNT(*) AS n FROM detail_requests WHERE company_id=$1 AND status='pending'`, [id]))?.n ?? 0), unreadThreads: Number(unread?.n ?? 0), openOffers: Number(openOffers?.n ?? 0), matchingRequirements: Number(openReqs?.n ?? 0), stats30, memberRole: req.user!.companyRole ?? 'owner' });
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  contactPerson: z.string().trim().min(2).max(100).optional(),
  linkedinUrl: z.string().trim().max(300).optional().nullable(),
  about: z.string().trim().max(3000).optional().nullable(),
  website: z.string().trim().max(300).optional().nullable(),
  location: z.string().trim().max(150).optional().nullable(),
  teamSize: z.string().trim().max(50).optional().nullable(),
  technologies: z.array(z.string().trim().min(1).max(50)).max(40).optional(),
  yearsInBusiness: z.number().int().min(0).max(100).optional().nullable(),
  foundedYear: z.number().int().min(1900).max(new Date().getFullYear()).optional().nullable(),
  services: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  industries: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
});

companyRouter.put('/me', async (req, res) => {
  const id = companyIdOf(req);
  const b = profileSchema.parse(req.body);
  const map: Record<string, string> = { name: 'name', contactPerson: 'contact_person', linkedinUrl: 'linkedin_url', about: 'about', website: 'website', location: 'location', teamSize: 'team_size', technologies: 'technologies', yearsInBusiness: 'years_in_business', foundedYear: 'founded_year', services: 'services', industries: 'industries' };
  const sets: string[] = [];
  const params: unknown[] = [id];
  for (const [k, col] of Object.entries(map)) {
    if ((b as any)[k] !== undefined) { params.push((b as any)[k]); sets.push(`${col}=$${params.length}`); }
  }
  if (sets.length) await q(`UPDATE companies SET ${sets.join(', ')} WHERE id=$1`, params);
  await recomputeCompany(id);
  res.json({ company: ownCompany(await loadCompany(id)) });
});

companyRouter.post('/me/logo', upload.single('file'), async (req, res) => {
  const id = companyIdOf(req);
  if (!req.file) throw badRequest('Choose an image file.');
  const ext = sniff(req.file.buffer);
  if (!ext || !['.png', '.jpg', '.webp'].includes(ext)) throw badRequest('Upload a PNG, JPG or WebP image.');
  const c = await loadCompany(id);
  const key = newKey(`logos/${id}`, ext);
  await putFile(key, req.file.buffer, MIME[ext]);
  if (c.logo_key) await deleteFile(c.logo_key);
  await q('UPDATE companies SET logo_key=$2 WHERE id=$1', [id, key]);
  await recomputeCompany(id);
  res.json({ ok: true });
});

/* ---------------- Outside review sites ---------------- */

companyRouter.get('/review-sources', async (req, res) => {
  const rows = await q('SELECT * FROM company_review_sources WHERE company_id=$1', [companyIdOf(req)]);
  res.json({ sources: rows.map(serializeSource), staleDays: SOURCE_STALE_DAYS });
});

const sourceSchema = z.object({
  url: z.string().trim().min(8).max(500),
  reviewCount: z.number().int().min(1, 'Enter how many reviews you have there.').max(100000),
  rating: z.number().min(1).max(5),
});

companyRouter.put('/review-sources/:platform', async (req, res) => {
  const id = companyIdOf(req);
  const platform = z.enum(REVIEW_PLATFORM_KEYS).parse(req.params.platform);
  const b = sourceSchema.parse(req.body);
  if (!linkMatchesPlatform(platform, b.url)) throw badRequest(`The link must be your ${reviewPlatform(platform)!.name} profile page (${reviewPlatform(platform)!.hosts[0]}).`);
  const rating = Math.round(b.rating * 10) / 10;
  // Any change goes back to the admin for a fresh check; the old verified numbers stop counting until then.
  await q(
    `INSERT INTO company_review_sources(company_id, platform, url, review_count, rating) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (company_id, platform) DO UPDATE SET url=EXCLUDED.url, review_count=EXCLUDED.review_count, rating=EXCLUDED.rating,
       status='pending', admin_note=NULL, submitted_at=now(), verified_at=NULL, verified_by=NULL`,
    [id, platform, b.url, b.reviewCount, rating],
  );
  await recomputeReviewTotals(id);
  const row = await one('SELECT * FROM company_review_sources WHERE company_id=$1 AND platform=$2', [id, platform]);
  res.json({ source: serializeSource(row) });
});

companyRouter.delete('/review-sources/:platform', async (req, res) => {
  const id = companyIdOf(req);
  await q('DELETE FROM company_review_sources WHERE company_id=$1 AND platform=$2', [id, req.params.platform]);
  await recomputeReviewTotals(id);
  res.json({ ok: true });
});

/* ---------------- Developers ---------------- */

const skillInput = z.object({ name: z.string().trim().min(1).max(60), years: z.number().min(0).max(50) });
const developerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().min(3, 'Enter the developer’s official email').max(200),
  peid: z.string().trim().max(40).optional().nullable(),
  roleTitle: z.string().trim().min(2).max(100),
  expYears: z.number().int().min(0).max(50),
  expMonthsPart: z.number().int().min(0).max(11).default(0),
  skills: z.array(skillInput).min(1).max(40),
  education: z.array(z.object({ degree: z.string().trim().min(1).max(150), institute: z.string().trim().max(200).default(''), year: z.string().trim().max(10).default('') })).max(10).default([]),
  workExperience: z.array(z.object({ employer: z.string().trim().min(1).max(150), role: z.string().trim().max(100).default(''), from: z.string().trim().max(20).default(''), to: z.string().trim().max(20).default('') })).max(20).default([]),
  projects: z.array(z.object({ name: z.string().trim().min(1).max(150), description: z.string().trim().max(2000).default(''), technologies: z.array(z.string().trim().max(50)).max(30).default([]) })).max(30).default([]),
  availableFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  engagement: z.enum(['full-time', 'part-time', 'both']).default('full-time'),
  rateMonthlyPaise: z.number().int().min(0).max(100000000000).optional().nullable(),
  rateHourlyPaise: z.number().int().min(0).max(100000000).optional().nullable(),
  skillTestUrl: z.string().trim().max(500).optional().nullable(),
  skillTestNote: z.string().trim().max(300).optional().nullable(),
  interviewHours: interviewHoursSchema.optional().nullable(),
});

async function normalizeSkills(input: { name: string; years: number }[]) {
  const out: { skillId: number | null; name: string; years: number }[] = [];
  const ids: number[] = [];
  for (const s of input) {
    const r = await resolveSkill(s.name);
    if (r) { if (!ids.includes(r.id)) { ids.push(r.id); out.push({ skillId: r.id, name: r.name, years: s.years }); } }
    else out.push({ skillId: null, name: s.name, years: s.years });
  }
  return { skills: out, ids };
}

/** A developer's email must be official: the company's own domain, or one that looks like the company name. Several developers can share one email. */
async function assertOfficialEmail(companyId: string, email: string) {
  const shape = checkWorkEmail(email);
  if (!shape.ok) throw badRequest(shape.message, 'email_invalid');
  const co = await one('SELECT name, work_email FROM companies WHERE id=$1', [companyId]);
  const domain = emailDomain(email);
  if (co && domain !== emailDomain(co.work_email) && !domainMatchesCompany(domain, co.name)) {
    throw badRequest(`Use an official ${co.name} email (for example name@${emailDomain(co.work_email)}). ${domain} does not look like your company.`, 'email_domain');
  }
}

async function saveDeveloper(companyId: string, id: string | null, b: z.infer<typeof developerSchema>) {
  await assertOfficialEmail(companyId, b.email);
  const { skills, ids } = await normalizeSkills(b.skills);
  const expMonths = b.expYears * 12 + b.expMonthsPart;
  if (b.peid) {
    const clash = await one('SELECT id, company_id FROM developers WHERE peid=$1 AND status<>$2', [b.peid, 'removed']);
    if (clash && clash.id !== id) throw badRequest(clash.company_id === companyId ? 'A developer with this PEID is already in your list.' : 'This PEID is already listed by another company.', 'peid_taken');
  }
  if (b.skillTestUrl && !/^https:\/\//i.test(b.skillTestUrl)) throw badRequest('The skill test link must start with https://');
  const params = [companyId, b.name, b.email.toLowerCase(), b.peid || null, b.roleTitle, expMonths, JSON.stringify(skills), ids, JSON.stringify(b.education), JSON.stringify(b.workExperience), JSON.stringify(b.projects),
    b.availableFrom || null, b.engagement, b.rateMonthlyPaise || null, b.rateHourlyPaise || null, b.skillTestUrl || null, b.skillTestNote || null];
  let row;
  if (id) {
    row = await one(
      `UPDATE developers SET name=$2, email=$3, peid=$4, role_title=$5, exp_months=$6, skills=$7, skill_ids=$8, education=$9, work_experience=$10, projects=$11,
              available_from=$12, engagement=$13, rate_monthly_paise=$14, rate_hourly_paise=$15, skill_test_url=$16, skill_test_note=$17, updated_at=now()
        WHERE id=$18 AND company_id=$1 RETURNING *`,
      [...params, id],
    );
    if (!row) throw notFound('Developer not found.');
  } else {
    row = await one(
      `INSERT INTO developers(company_id, name, email, peid, role_title, exp_months, skills, skill_ids, education, work_experience, projects, available_from, engagement, rate_monthly_paise, rate_hourly_paise, skill_test_url, skill_test_note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING *`,
      params,
    );
  }
  if (b.interviewHours !== undefined) await q('UPDATE developers SET interview_hours=$2 WHERE id=$1', [row.id, b.interviewHours ? JSON.stringify(b.interviewHours) : null]);
  await q('UPDATE developers SET profile_complete=$2 WHERE id=$1', [row.id, developerComplete(row)]);
  await refreshSearchVector(row.id);
  await recomputeCompany(companyId);
  return (await one('SELECT * FROM developers WHERE id=$1', [row.id]))!;
}

const DEV_WITH_SLOT = `SELECT d.*, co.completeness AS company_completeness, co.verified AS company_verified, s.starts_at AS slot_starts_at, s.ends_at AS slot_ends_at FROM developers d JOIN companies co ON co.id=d.company_id LEFT JOIN slots s ON s.developer_id=d.id AND s.status='active'`;

companyRouter.get('/developers', async (req, res) => {
  const id = companyIdOf(req);
  const status = typeof req.query.status === 'string' ? req.query.status : null;
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const params: unknown[] = [id];
  let where = `d.company_id=$1 AND d.status<>'removed'`;
  if (status) { params.push(status); where += ` AND d.status=$${params.length}`; }
  if (search) { params.push(`%${search}%`); where += ` AND (d.name ILIKE $${params.length} OR d.peid ILIKE $${params.length} OR d.platform_id ILIKE $${params.length} OR d.role_title ILIKE $${params.length})`; }
  const rows = await q(`${DEV_WITH_SLOT} WHERE ${where} ORDER BY d.updated_at DESC`, params);
  res.json({ developers: rows.map(devForOwner), slots: await slotSummary(id) });
});

companyRouter.get('/developers/by-peid/:peid', async (req, res) => {
  const id = companyIdOf(req);
  const row = await one(`${DEV_WITH_SLOT} WHERE d.company_id=$1 AND upper(d.peid)=upper($2) AND d.status<>'removed'`, [id, req.params.peid]);
  if (!row) throw notFound('No developer with this PEID in your list.');
  res.json({ developer: devForOwner(row) });
});

companyRouter.get('/developers/:id', async (req, res) => {
  const id = companyIdOf(req);
  const row = await one(`${DEV_WITH_SLOT} WHERE d.id=$1 AND d.company_id=$2 AND d.status<>'removed'`, [req.params.id, id]);
  if (!row) throw notFound('Developer not found.');
  res.json({ developer: devForOwner(row) });
});

companyRouter.post('/developers', async (req, res) => {
  const id = companyIdOf(req);
  const b = developerSchema.parse(req.body);
  const row = await saveDeveloper(id, null, b);
  res.status(201).json({ developer: devForOwner(row) });
});

companyRouter.put('/developers/:id', async (req, res) => {
  const id = companyIdOf(req);
  const b = developerSchema.parse(req.body);
  const row = await saveDeveloper(id, req.params.id, b);
  res.json({ developer: devForOwner(row) });
});

/** Fetches a developer's saved details from PEID so the company does not retype them. */
companyRouter.get('/peid/:peid', async (req, res) => {
  companyIdOf(req);
  const profile = await peid.fetchProfile(req.params.peid);
  if (!profile) throw notFound('No record found for this PEID. You can add the developer by hand.');
  res.json({ mode: peid.mode, profile });
});

/**
 * Creates a PEID for a developer who does not have one and emails them to complete it.
 * Safe to call again: a developer who already has a PEID is left alone.
 */
companyRouter.post('/developers/:id/create-peid', async (req, res) => {
  const id = companyIdOf(req);
  const d = await one('SELECT d.*, c.name AS company_name FROM developers d JOIN companies c ON c.id=d.company_id WHERE d.id=$1 AND d.company_id=$2', [req.params.id, id]);
  if (!d) throw notFound('Developer not found.');
  if (d.peid) return res.json({ developer: devForOwner(d), created: false });
  if (!d.email) throw badRequest('Add the developer\'s email first so we can send them the PEID link.');
  const created = await peid.createPeid({ name: d.name, email: d.email, roleTitle: d.role_title });
  await q('UPDATE developers SET peid=$2, peid_invited_at=now(), updated_at=now() WHERE id=$1', [d.id, created.peid]);
  sendLater('peid_invite', d.email, { developerName: d.name, companyName: d.company_name, peid: created.peid, completeUrl: created.completeUrl });
  const row = await one(`${DEV_WITH_SLOT} WHERE d.id=$1`, [d.id]);
  res.json({ developer: devForOwner(row), created: true, mode: peid.mode });
});

companyRouter.post('/developers/:id/resume', upload.single('file'), async (req, res) => {
  const id = companyIdOf(req);
  if (!req.file) throw badRequest('Choose a PDF or DOCX file.');
  const ext = sniff(req.file.buffer);
  if (ext !== '.pdf' && ext !== '.docx') throw badRequest('Upload a PDF or DOCX file.');
  const d = await one('SELECT id, resume_key FROM developers WHERE id=$1 AND company_id=$2', [req.params.id, id]);
  if (!d) throw notFound('Developer not found.');
  const key = newKey(`resumes/${id}/${d.id}`, ext);
  await putFile(key, req.file.buffer, MIME[ext]);
  if (d.resume_key) await deleteFile(d.resume_key);
  await q('UPDATE developers SET resume_key=$2, updated_at=now() WHERE id=$1', [d.id, key]);
  const row = (await one('SELECT * FROM developers WHERE id=$1', [d.id]))!;
  await q('UPDATE developers SET profile_complete=$2 WHERE id=$1', [row.id, developerComplete(row)]);
  await recomputeCompany(id);
  res.json({ ok: true });
});

/** The resume is visible to the owning company only. */
companyRouter.get('/developers/:id/resume', async (req, res) => {
  const id = companyIdOf(req);
  const d = await one('SELECT name, resume_key FROM developers WHERE id=$1 AND company_id=$2', [req.params.id, id]);
  if (!d?.resume_key) throw notFound('No resume uploaded.');
  const ext = path.extname(d.resume_key);
  const f = await getFile(d.resume_key);
  res.setHeader('content-type', MIME[ext] ?? 'application/octet-stream');
  res.setHeader('content-disposition', `inline; filename="${d.name.replace(/[^\w .-]/g, '_')}${ext}"`);
  res.send(f.body);
});

companyRouter.post('/developers/:id/list', async (req, res) => {
  const id = companyIdOf(req);
  const c = await loadCompany(id);
  if (c.status !== 'approved') throw badRequest('Your company is waiting for approval. Developers can be listed once it is approved.', 'not_approved');
  await listDeveloper(id, req.params.id);
  const row = await one(`${DEV_WITH_SLOT} WHERE d.id=$1`, [req.params.id]);
  res.json({ developer: devForOwner(row), slots: await slotSummary(id) });
});

companyRouter.post('/developers/:id/hide', async (req, res) => {
  const id = companyIdOf(req);
  const r = await one(`UPDATE developers SET status='hidden', updated_at=now() WHERE id=$1 AND company_id=$2 AND status='listed' RETURNING id`, [req.params.id, id]);
  if (!r) throw badRequest('Only a listed developer can be hidden.');
  await recomputeCompany(id);
  res.json({ ok: true });
});

companyRouter.post('/developers/:id/hired', async (req, res) => {
  const id = companyIdOf(req);
  await markHired(id, req.params.id);
  res.json({ ok: true });
});

companyRouter.delete('/developers/:id', async (req, res) => {
  const id = companyIdOf(req);
  await tx(async (c) => {
    const d = (await c.query('SELECT id, resume_key FROM developers WHERE id=$1 AND company_id=$2 FOR UPDATE', [req.params.id, id])).rows[0];
    if (!d) throw notFound('Developer not found.');
    await c.query(`UPDATE developers SET status='removed', peid=NULL, updated_at=now() WHERE id=$1`, [d.id]);
    // An active slot stays active until its month ends, so the refund rule still applies.
  });
  await recomputeCompany(id);
  res.json({ ok: true });
});

/* ---------------- Bulk upload (XLSX or CSV) ---------------- */

companyRouter.get('/developers-template.csv', (_req, res) => {
  res.setHeader('content-type', 'text/csv');
  res.setHeader('content-disposition', 'attachment; filename="developers-template.csv"');
  res.send(
    'name,email,peid,role_title,experience_years,skills,education,projects\n' +
    'Asha Patel,asha@example.com,9876543210,,React Developer,3,"React:3; TypeScript:2; Node.js:1","B.Tech Computer Science | Gujarat University | 2021","Retail dashboard: React admin for stock and orders [React; Node.js]"\n',
  );
});

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cell += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function parseXlsx(buf: Buffer): string[][] {
  const files = unzipSync(new Uint8Array(buf));
  const sharedXml = files['xl/sharedStrings.xml'] ? strFromU8(files['xl/sharedStrings.xml']) : '';
  const shared = [...sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => decodeXml(t[1])).join(''));
  const sheetName = Object.keys(files).find((k) => /^xl\/worksheets\/sheet1\.xml$/.test(k)) ?? Object.keys(files).find((k) => k.startsWith('xl/worksheets/sheet'));
  if (!sheetName) throw badRequest('The spreadsheet has no sheet.');
  const xml = strFromU8(files[sheetName]);
  const rows: string[][] = [];
  for (const rm of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    for (const cm of rm[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = cm[1].split('').reduce((a, ch) => a * 26 + (ch.charCodeAt(0) - 64), 0) - 1;
      const attrs = cm[2];
      const inner = cm[3] ?? '';
      let v = '';
      const t = /t="(\w+)"/.exec(attrs)?.[1];
      if (t === 's') v = shared[Number(/<v>(\d+)<\/v>/.exec(inner)?.[1] ?? -1)] ?? '';
      else if (t === 'inlineStr') v = decodeXml(/<t[^>]*>([\s\S]*?)<\/t>/.exec(inner)?.[1] ?? '');
      else v = decodeXml(/<v>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? '');
      cells[col] = v;
    }
    for (let i = 0; i < cells.length; i++) cells[i] = cells[i] ?? '';
    if (cells.some((c) => c.trim() !== '')) rows.push(cells);
  }
  return rows;
}

function decodeXml(s: string) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

companyRouter.post('/developers/bulk', upload.single('file'), async (req, res) => {
  const id = companyIdOf(req);
  if (!req.file) throw badRequest('Choose a CSV or XLSX file.');
  const name = req.file.originalname.toLowerCase();
  let rows: string[][];
  if (name.endsWith('.csv')) rows = parseCsv(req.file.buffer.toString('utf8').replace(/^﻿/, ''));
  else if (name.endsWith('.xlsx') && sniff(req.file.buffer) === '.docx') rows = parseXlsx(req.file.buffer);
  else throw badRequest('Upload a CSV or XLSX file. Download the template to see the columns.');
  if (rows.length < 2) throw badRequest('The file has no developer rows.');
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  const col = (r: string[], k: string) => (r[header.indexOf(k)] ?? '').trim();
  const results: { row: number; name: string; ok: boolean; error?: string }[] = [];
  for (let i = 1; i < rows.length && i <= 500; i++) {
    const r = rows[i];
    const rowName = col(r, 'name');
    try {
      const skills = col(r, 'skills').split(';').map((s) => s.trim()).filter(Boolean).map((s) => {
        const [n, y] = s.split(':');
        return { name: n.trim(), years: Number(y ?? 0) || 0 };
      });
      const education = col(r, 'education').split(';').map((e) => e.trim()).filter(Boolean).map((e) => {
        const [degree, institute = '', year = ''] = e.split('|').map((x) => x.trim());
        return { degree, institute, year };
      });
      const projects = col(r, 'projects').split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
        const m = /^(.*?):\s*(.*?)(?:\s*\[(.*)\])?$/.exec(p);
        return { name: (m?.[1] ?? p).trim(), description: (m?.[2] ?? '').trim(), technologies: (m?.[3] ?? '').split(/[;,]/).map((t) => t.trim()).filter(Boolean) };
      });
      const b = developerSchema.parse({
        name: rowName, email: col(r, 'email'), peid: col(r, 'peid') || null,
        roleTitle: col(r, 'role_title'), expYears: Math.floor(Number(col(r, 'experience_years')) || 0),
        expMonthsPart: Math.round(((Number(col(r, 'experience_years')) || 0) % 1) * 12),
        skills, education, workExperience: [], projects,
      });
      await saveDeveloper(id, null, b);
      results.push({ row: i + 1, name: rowName, ok: true });
    } catch (e: any) {
      results.push({ row: i + 1, name: rowName, ok: false, error: e?.issues?.[0] ? `${e.issues[0].path.join('.')}: ${e.issues[0].message}` : String(e?.message ?? e) });
    }
  }
  res.json({ added: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results });
});

/* ---------------- Skills list for forms ---------------- */

companyRouter.get('/skills', async (_req, res) => {
  res.json((await allSkills()).map((s) => ({ id: s.id, name: s.name })));
});

/* ---------------- Billing ---------------- */

companyRouter.get('/billing', async (req, res) => {
  const id = companyIdOf(req);
  const [b, slots, c, active, orders, invoices, refunds, ledger, holds] = await Promise.all([
    getBilling(),
    slotSummary(id),
    loadCompany(id),
    q(`SELECT s.id, s.starts_at, s.ends_at, s.price_paise, d.name AS developer_name, d.id AS developer_id FROM slots s LEFT JOIN developers d ON d.id=s.developer_id WHERE s.company_id=$1 AND s.status='active' ORDER BY s.ends_at`, [id]),
    q(`SELECT id, slots, purpose, featured_days, unit_price_paise, amount_paise, status, razorpay_order_id, razorpay_payment_id, created_at, paid_at FROM orders WHERE company_id=$1 ORDER BY created_at DESC LIMIT 100`, [id]),
    q(`SELECT i.id, i.number, i.amount_paise, i.issued_at, o.slots FROM invoices i JOIN orders o ON o.id=i.order_id WHERE i.company_id=$1 ORDER BY i.issued_at DESC LIMIT 100`, [id]),
    q(`SELECT r.id, r.amount_paise, r.percent, r.status, r.reason, r.created_at, r.processed_at, d.name AS developer_name, s.starts_at, s.ends_at
         FROM refunds r LEFT JOIN slots s ON s.id=r.slot_id LEFT JOIN detail_requests dr ON dr.id=r.detail_request_id LEFT JOIN developers d ON d.id=COALESCE(s.developer_id, dr.developer_id)
        WHERE r.company_id=$1 ORDER BY r.created_at DESC LIMIT 100`, [id]),
    q(`SELECT kind, amount_paise, note, created_at FROM ledger_entries WHERE company_id=$1 ORDER BY created_at DESC LIMIT 200`, [id]),
    q(`SELECT r.id, r.amount_paise, r.hold_status, r.outcome, r.unlocked_at, r.outcome_at, d.name AS developer_name FROM detail_requests r JOIN developers d ON d.id=r.developer_id
        WHERE r.company_id=$1 AND r.hold_status<>'none' ORDER BY r.unlocked_at DESC LIMIT 200`, [id]),
  ]);
  res.json({
    pricePerDeveloperPaise: b.pricePerDeveloperPaise, refundPercent: b.refundPercent, listingDays: b.listingDays, gstPercent: b.gstPercent, maxSlotsPerPurchase: b.maxSlotsPerPurchase,
    slots, activeListings: active.map((s) => ({ id: s.id, developerId: s.developer_id, developerName: s.developer_name, startsAt: s.starts_at, endsAt: s.ends_at, pricePaise: s.price_paise })),
    orders: orders.map((o) => ({ id: o.id, slots: o.slots, purpose: o.purpose, featuredDays: o.featured_days, unitPricePaise: o.unit_price_paise, amountPaise: o.amount_paise, status: o.status, razorpayOrderId: o.razorpay_order_id, paymentId: o.razorpay_payment_id, createdAt: o.created_at, paidAt: o.paid_at })),
    invoices: invoices.map((i) => ({ id: i.id, number: i.number, amountPaise: i.amount_paise, issuedAt: i.issued_at, slots: i.slots })),
    refunds: refunds.map((r) => ({ id: r.id, amountPaise: r.amount_paise, percent: r.percent, status: r.status, reason: r.reason, createdAt: r.created_at, processedAt: r.processed_at, developerName: r.developer_name, startsAt: r.starts_at, endsAt: r.ends_at })),
    holds: holds.map((h) => ({ id: h.id, amountPaise: h.amount_paise, holdStatus: h.hold_status, outcome: h.outcome, unlockedAt: h.unlocked_at, outcomeAt: h.outcome_at, developerName: h.developer_name })),
    ledger: ledger.map((l) => ({ kind: l.kind, amountPaise: l.amount_paise, note: l.note, createdAt: l.created_at })),
    billingDetails: { gstin: c.gstin ?? '', billingAddress: c.billing_address ?? '', billingState: c.billing_state ?? '' },
    paymentsMock: razorpay.mock,
    verificationPricePaise: b.verificationPricePaise ?? 0,
    featured: { pricePaise: b.featuredPricePaise, days: b.featuredDays, until: c.featured_until ?? null, active: !!(c.featured_until && new Date(c.featured_until).getTime() > Date.now()) },
  });
});

companyRouter.post('/billing/orders', async (req, res) => {
  const id = companyIdOf(req);
  const { slots } = z.object({ slots: z.number().int().min(1) }).parse(req.body);
  const c = await loadCompany(id);
  const o = await createSlotOrder(id, slots);
  res.status(201).json({
    order: { id: o.id, razorpayOrderId: o.razorpay_order_id, amountPaise: o.amount_paise, slots: o.slots, currency: o.currency },
    checkout: { keyId: razorpay.keyId, mock: razorpay.mock, name: c.name, email: c.work_email },
  });
});

companyRouter.get('/billing/invoices/:id', async (req, res) => {
  res.json({ invoice: await loadInvoice(String(req.params.id), { companyId: companyIdOf(req) }) });
});

companyRouter.get('/billing/invoices/:id/pdf', async (req, res) => {
  await sendPdf(res, await loadInvoice(String(req.params.id), { companyId: companyIdOf(req) }), req.query.view === '1');
});

/** "Email me": sends the PDF to the signed-in user's email. */
companyRouter.post('/billing/invoices/:id/email', async (req, res) => {
  const v = await loadInvoice(String(req.params.id), { companyId: companyIdOf(req) });
  await emailInvoice(v, req.user!.email, req.user!.name);
  res.json({ ok: true, sentTo: req.user!.email });
});

/** Buyer GST details printed on new invoices. */
companyRouter.put('/billing/details', async (req, res) => {
  const d = parseBillingDetails(req.body);
  await q('UPDATE companies SET gstin=$2, billing_address=$3, billing_state=$4 WHERE id=$1', [companyIdOf(req), d.gstin, d.billingAddress, d.billingState]);
  res.json(d);
});

/* ---------------- Reviews received ---------------- */

companyRouter.get('/reviews', async (req, res) => {
  const id = companyIdOf(req);
  const c = await loadCompany(id);
  const rows = await q(`SELECT r.id, r.rating, r.title, r.body, r.status, r.created_at, r.removal_requested_at, u.name AS client_name FROM reviews r JOIN users u ON u.id=r.client_user_id WHERE r.company_id=$1 AND r.status<>'removed' ORDER BY r.created_at DESC`, [id]);
  res.json({ ratingAvg: Number(c.rating_avg), reviewCount: c.review_count, reviews: rows.map((r) => ({ id: r.id, rating: r.rating, title: r.title, body: r.body, status: r.status, createdAt: r.created_at, clientName: r.client_name, canRequestRemoval: r.status === 'approved' && r.rating <= 3 && !r.removal_requested_at, removalRequested: !!r.removal_requested_at })) });
});

/* ---------------- Shortlists: pay to open the chat (amount held), or decline ---------------- */

async function unlockInfo() {
  const b = await getBilling();
  const { base, total } = unlockAmount(b);
  return { unlockPricePaise: base, unlockTotalPaise: total, gstPercent: b.gstPercent };
}

companyRouter.get('/requests', async (req, res) => {
  const id = companyIdOf(req);
  res.json({ requests: await listDetailRequests(id), ...(await unlockInfo()) });
});

companyRouter.get('/requests/:id', async (req, res) => {
  const id = companyIdOf(req);
  res.json({ request: await getDetailRequest(id, String(req.params.id)), ...(await unlockInfo()), paymentsMock: razorpay.mock });
});

companyRouter.post('/requests/:id/unlock', async (req, res) => {
  const id = companyIdOf(req);
  const c = await loadCompany(id);
  const o = await createUnlockOrder(id, String(req.params.id));
  if (!o) return res.json({ ok: true, unlocked: true });
  res.status(201).json({
    order: { id: o.id, razorpayOrderId: o.razorpay_order_id, amountPaise: o.amount_paise, currency: o.currency },
    checkout: { keyId: razorpay.keyId, mock: razorpay.mock, name: c.name, email: c.work_email },
  });
});

companyRouter.post('/requests/:id/decline', async (req, res) => {
  await declineRequest(companyIdOf(req), String(req.params.id));
  res.json({ ok: true });
});

/* ---------------- Review requests and removal of low reviews ---------------- */

/** Every client the company has an open chat with, with the state of each review request. */
companyRouter.get('/review-requests', async (req, res) => {
  const id = companyIdOf(req);
  const rows = await q(
    `SELECT d.id AS developer_id, d.name AS developer_name, d.hired_at, t.client_user_id, u.name AS client_name,
            rr.status AS request_status, rr.created_at AS requested_at,
            (SELECT r.status FROM reviews r WHERE r.company_id=$1 AND r.client_user_id=t.client_user_id AND r.status<>'removed' LIMIT 1) AS review_status
       FROM threads t
       JOIN developers d ON d.id=t.developer_id
       JOIN users u ON u.id=t.client_user_id
       LEFT JOIN review_requests rr ON rr.company_id=t.company_id AND rr.client_user_id=t.client_user_id AND rr.developer_id=d.id
      WHERE t.company_id=$1
      ORDER BY t.last_message_at DESC NULLS LAST, u.name`,
    [id],
  );
  res.json({ items: rows.map((r) => ({ developerId: r.developer_id, developerName: r.developer_name, hiredAt: r.hired_at, clientUserId: r.client_user_id, clientName: r.client_name, requestStatus: r.request_status, requestedAt: r.requested_at, reviewed: !!r.review_status, reviewStatus: r.review_status ?? null })) });
});

companyRouter.post('/review-requests', async (req, res) => {
  const id = companyIdOf(req);
  const b = z.object({ developerId: z.uuid(), clientUserId: z.uuid() }).parse(req.body);
  const dev = await one(`SELECT id, name FROM developers WHERE id=$1 AND company_id=$2`, [b.developerId, id]);
  if (!dev) throw notFound('Developer not found.');
  const thread = await one('SELECT id FROM threads WHERE company_id=$1 AND client_user_id=$2 AND developer_id=$3 ORDER BY last_message_at DESC LIMIT 1', [id, b.clientUserId, b.developerId]);
  if (!thread) throw badRequest('You can ask for a review once you have a chat with this client.');
  if (await one(`SELECT 1 FROM reviews WHERE company_id=$1 AND client_user_id=$2 AND status<>'removed'`, [id, b.clientUserId])) throw badRequest('This client has already reviewed your company.');
  const r = await one(
    `INSERT INTO review_requests(company_id, client_user_id, developer_id, thread_id) VALUES ($1,$2,$3,$4)
     ON CONFLICT (company_id, client_user_id, developer_id) DO NOTHING RETURNING id`,
    [id, b.clientUserId, b.developerId, thread.id],
  );
  if (!r) throw badRequest('You have already asked this client for a review.');
  const client = await one('SELECT name, email FROM users WHERE id=$1', [b.clientUserId]);
  const co = await loadCompany(id);
  if (client) sendLater('review_request', client.email, { name: client.name, companyName: co.name, developerName: dev.name, reviewUrl: `${config.publicSiteUrl}/client/reviews` });
  notifyUser(b.clientUserId, { kind: 'review_request', title: `${co.name} asked for a review`, body: `How was working with ${dev.name}? It takes a minute.`, url: '/client/reviews' });
  res.status(201).json({ ok: true });
});

/** Only reviews of 3 stars or less can be sent to our team for removal. */
companyRouter.post('/reviews/:id/request-removal', async (req, res) => {
  const id = companyIdOf(req);
  const b = z.object({ reason: z.string().trim().min(5, 'Tell us briefly why this review is wrong').max(500) }).parse(req.body);
  const r = await one(`SELECT id, rating, removal_requested_at FROM reviews WHERE id=$1 AND company_id=$2 AND status='approved'`, [req.params.id, id]);
  if (!r) throw notFound('Review not found.');
  if (r.rating > 3) throw badRequest('Only reviews of 3 stars or less can be sent for removal.');
  if (r.removal_requested_at) throw badRequest('You have already asked our team to check this review.');
  await q('UPDATE reviews SET removal_requested_at=now(), removal_reason=$2 WHERE id=$1', [r.id, b.reason]);
  res.json({ ok: true });
});

/* ---------------- Developer Verified badge: ID + skill test, checked by the admin ---------------- */

companyRouter.post('/developers/:id/verification', upload.single('file'), async (req, res) => {
  const id = companyIdOf(req);
  const d = await one('SELECT * FROM developers WHERE id=$1 AND company_id=$2', [req.params.id, id]);
  if (!d || d.status === 'removed') throw notFound('Developer not found.');
  if (d.verify_status === 'verified') throw badRequest('This developer is already verified.');
  if (!d.skill_test_url) throw badRequest('Add a skill test link to the profile first (HackerRank, Codility or similar), then send for verification.');
  if (!req.file && !d.verify_id_key) throw badRequest('Attach a government photo ID of the developer (PDF or image).');
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 500) : '';
  let key = d.verify_id_key as string | null;
  let name = d.verify_id_name as string | null;
  if (req.file) {
    const ext = sniff(req.file.buffer);
    if (!ext || !['.pdf', '.png', '.jpg', '.webp'].includes(ext)) throw badRequest('Upload the ID as a PDF, PNG, JPG or WebP file.');
    key = newKey(`dev-id/${id}/${d.id}`, ext);
    await putFile(key, req.file.buffer, MIME[ext]);
    if (d.verify_id_key) await deleteFile(d.verify_id_key);
    name = req.file.originalname.slice(0, 120);
  }
  await q(
    `UPDATE developers SET verify_id_key=$2, verify_id_name=$3, verify_note=$4, verify_status='submitted', verify_submitted_at=now(), verify_admin_note=NULL, updated_at=now() WHERE id=$1`,
    [d.id, key, name, note || null],
  );
  const row = await one(`${DEV_WITH_SLOT} WHERE d.id=$1`, [d.id]);
  res.json({ developer: devForOwner(row) });
});

/* ---------------- Developer intro video: a link, or an uploaded MP4/WebM ---------------- */

const VIDEO_LINK = /^https:\/\/[^\s]+$/i;

companyRouter.put('/developers/:id/intro-video', async (req, res) => {
  const id = companyIdOf(req);
  const { url } = z.object({ url: z.string().trim().max(500) }).parse(req.body);
  if (!VIDEO_LINK.test(url)) throw badRequest('The video link must start with https://');
  const d = await one('SELECT id, intro_video_key FROM developers WHERE id=$1 AND company_id=$2', [req.params.id, id]);
  if (!d) throw notFound('Developer not found.');
  if (d.intro_video_key) await deleteFile(d.intro_video_key);
  await q('UPDATE developers SET intro_video_url=$2, intro_video_key=NULL, updated_at=now() WHERE id=$1', [d.id, url]);
  const row = await one(`${DEV_WITH_SLOT} WHERE d.id=$1`, [d.id]);
  res.json({ developer: devForOwner(row) });
});

companyRouter.post('/developers/:id/intro-video', videoUpload.single('file'), async (req, res) => {
  const id = companyIdOf(req);
  if (!req.file) throw badRequest(`Choose an MP4 or WebM video of up to ${VIDEO_MAX_MB} MB.`);
  const ext = sniffVideo(req.file.buffer);
  if (!ext) throw badRequest('Upload the video as an MP4 or WebM file.');
  const d = await one('SELECT id, intro_video_key FROM developers WHERE id=$1 AND company_id=$2', [req.params.id, id]);
  if (!d) throw notFound('Developer not found.');
  const key = newKey(`intro-video/${id}/${d.id}`, ext);
  await putFile(key, req.file.buffer, MIME[ext]);
  if (d.intro_video_key) await deleteFile(d.intro_video_key);
  await q('UPDATE developers SET intro_video_key=$2, intro_video_url=NULL, updated_at=now() WHERE id=$1', [d.id, key]);
  const row = await one(`${DEV_WITH_SLOT} WHERE d.id=$1`, [d.id]);
  res.json({ developer: devForOwner(row) });
});

companyRouter.delete('/developers/:id/intro-video', async (req, res) => {
  const id = companyIdOf(req);
  const d = await one('SELECT id, intro_video_key FROM developers WHERE id=$1 AND company_id=$2', [req.params.id, id]);
  if (!d) throw notFound('Developer not found.');
  if (d.intro_video_key) await deleteFile(d.intro_video_key);
  await q('UPDATE developers SET intro_video_key=NULL, intro_video_url=NULL, updated_at=now() WHERE id=$1', [d.id]);
  res.json({ ok: true });
});

companyRouter.get('/developers/:id/intro-video', async (req, res) => {
  const id = companyIdOf(req);
  const d = await one('SELECT intro_video_key FROM developers WHERE id=$1 AND company_id=$2', [req.params.id, id]);
  if (!d?.intro_video_key) throw notFound('No video uploaded.');
  const f = await getFile(d.intro_video_key);
  sendVideo(req, res, f.body, path.extname(d.intro_video_key));
});

/* ---------------- 48-hour replacement guarantee ---------------- */

companyRouter.get('/replacements', async (req, res) => {
  res.json(await companyReplacements(companyIdOf(req)));
});

companyRouter.post('/replacements/:id/offer', async (req, res) => {
  const { developerId } = z.object({ developerId: z.string().uuid('Pick a developer') }).parse(req.body);
  res.json(await offerReplacement(companyIdOf(req), String(req.params.id), developerId));
});

/* ---------------- Verification documents ---------------- */

companyRouter.post('/verification', upload.single('file'), async (req, res) => {
  const id = companyIdOf(req);
  if (!req.file) throw badRequest('Attach your GST certificate or certificate of incorporation (PDF or image).');
  const ext = sniff(req.file.buffer);
  if (!ext || !['.pdf', '.png', '.jpg', '.webp'].includes(ext)) throw badRequest('Upload a PDF, PNG, JPG or WebP file.');
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 500) : '';
  const gst = normalizeRegNumber(typeof req.body?.gstNumber === 'string' ? req.body.gstNumber : '');
  const cin = normalizeRegNumber(typeof req.body?.cinNumber === 'string' ? req.body.cinNumber : '');
  if (!gst && !cin) throw badRequest('Enter your GST number or CIN (or both).');
  if (gst && !isValidGstin(gst)) throw badRequest(GSTIN_ERROR);
  if (cin && !isValidCin(cin)) throw badRequest(CIN_ERROR);
  const c = await loadCompany(id);
  if ((((await getBilling()).verificationPricePaise ?? 0) > 0) && !c.verification_paid_at) throw badRequest('Pay the verification fee first, then upload your documents.');
  const key = newKey(`verification/${id}`, ext);
  await putFile(key, req.file.buffer, MIME[ext]);
  if (c.verification_doc_key) await deleteFile(c.verification_doc_key);
  await q(`UPDATE companies SET verification_doc_key=$2, verification_doc_name=$3, verification_status='submitted', verification_note=$4, verification_submitted_at=now(), gst_number=$5, cin_number=$6 WHERE id=$1`, [id, key, req.file.originalname.slice(0, 120), note || null, gst || null, cin || null]);
  res.json({ ok: true });
});

/* ---------------- Analytics ---------------- */

companyRouter.get('/analytics', async (req, res) => {
  const id = companyIdOf(req);
  const days = Math.min(365, Math.max(7, Number(req.query.days) || 30));
  res.json(await companyAnalytics(id, days));
});

/* ---------------- Featured listing (paid) ---------------- */

companyRouter.post('/billing/featured', async (req, res) => {
  const id = companyIdOf(req);
  const c = await loadCompany(id);
  if (c.status !== 'approved') throw badRequest('Featured listing is available once your company is approved.');
  const o = await createFeaturedOrder(id);
  res.status(201).json({
    order: { id: o.id, razorpayOrderId: o.razorpay_order_id, amountPaise: o.amount_paise, currency: o.currency, featuredDays: o.featured_days },
    checkout: { keyId: razorpay.keyId, mock: razorpay.mock, name: c.name, email: c.work_email },
  });
});

companyRouter.post('/developers/:id/feature', async (req, res) => {
  const id = companyIdOf(req);
  const c = await loadCompany(id);
  if (c.status !== 'approved') throw badRequest('Featured listing is available once your company is approved.');
  const o = await createDeveloperFeaturedOrder(id, String(req.params.id));
  res.status(201).json({
    order: { id: o.id, razorpayOrderId: o.razorpay_order_id, amountPaise: o.amount_paise, currency: o.currency, featuredDays: o.featured_days },
    checkout: { keyId: razorpay.keyId, mock: razorpay.mock, name: c.name, email: c.work_email },
  });
});

companyRouter.post('/verification/order', async (req, res) => {
  const id = companyIdOf(req);
  const c = await loadCompany(id);
  const o = await createVerificationOrder(id);
  res.status(201).json({
    order: { id: o.id, razorpayOrderId: o.razorpay_order_id, amountPaise: o.amount_paise, currency: o.currency },
    checkout: { keyId: razorpay.keyId, mock: razorpay.mock, name: c.name, email: c.work_email },
  });
});

/* ---------------- Team members (owner only, enforced above) ---------------- */

const inviteRole = z.enum(['manager', 'hr']);

async function sendInvite(companyId: string, userId: string, inviterName: string) {
  const token = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const m = await one(`UPDATE users u SET reset_token_hash=$2, reset_expires_at=now() + interval '7 days' FROM company_members cm, companies c
     WHERE u.id=$1 AND cm.user_id=u.id AND cm.company_id=$3 AND c.id=cm.company_id RETURNING u.email, u.name, cm.member_role, c.name AS company_name`, [userId, hash, companyId]);
  if (!m) throw notFound('Team member not found.');
  sendLater('team_invite', m.email, { name: m.name, inviterName, companyName: m.company_name, roleName: COMPANY_ROLE_LABELS[m.member_role as 'manager' | 'hr'] ?? 'Manager', setPasswordUrl: `${config.publicSiteUrl}/reset-password?token=${token}&welcome=1` });
}

companyRouter.get('/team', async (req, res) => {
  const id = companyIdOf(req);
  const rows = await q(`SELECT u.id, u.name, u.email, u.status, u.last_login_at, cm.member_role, cm.created_at FROM company_members cm JOIN users u ON u.id=cm.user_id WHERE cm.company_id=$1 ORDER BY (cm.member_role='owner') DESC, cm.created_at`, [id]);
  res.json({ members: rows.map((m) => ({ id: m.id, name: m.name, email: m.email, status: m.status, role: m.member_role, invitePending: m.member_role !== 'owner' && !m.last_login_at, lastLoginAt: m.last_login_at, joinedAt: m.created_at })), myRole: req.user!.companyRole ?? 'owner' });
});

companyRouter.post('/team', async (req, res) => {
  const id = companyIdOf(req);
  const b = z.object({ name: z.string().trim().min(2).max(100), email: z.email().max(200), role: inviteRole.default('manager') }).parse(req.body);
  const email = b.email.trim().toLowerCase();
  const count = await one('SELECT COUNT(*) AS n FROM company_members WHERE company_id=$1', [id]);
  if (Number(count?.n ?? 0) >= 10) throw badRequest('A company can have up to 10 team members.');
  const exists = await one('SELECT id FROM users WHERE lower(email)=$1', [email]);
  if (exists) throw badRequest('An account with this email already exists. Ask them to use a different email, or contact support.');
  const u = await tx(async (cx) => {
    const r = await cx.query(`INSERT INTO users(email, password_hash, role, name) VALUES ($1,$2,'company',$3) RETURNING id`, [email, await hashPassword(crypto.randomBytes(16).toString('hex')), b.name]);
    await cx.query(`INSERT INTO company_members(company_id, user_id, member_role, invited_by) VALUES ($1,$2,$3,$4)`, [id, r.rows[0].id, b.role, req.user!.id]);
    return r.rows[0];
  });
  await sendInvite(id, u.id, req.user!.name);
  res.status(201).json({ id: u.id });
});

companyRouter.put('/team/:userId', async (req, res) => {
  const id = companyIdOf(req);
  const b = z.object({ role: inviteRole }).parse(req.body);
  const m = await one(`UPDATE company_members SET member_role=$3 WHERE company_id=$1 AND user_id=$2 AND member_role<>'owner' RETURNING user_id`, [id, req.params.userId, b.role]);
  if (!m) throw notFound('Team member not found.');
  res.json({ ok: true });
});

companyRouter.post('/team/:userId/resend', async (req, res) => {
  const id = companyIdOf(req);
  const m = await one(`SELECT u.last_login_at FROM company_members cm JOIN users u ON u.id=cm.user_id WHERE cm.company_id=$1 AND cm.user_id=$2 AND cm.member_role<>'owner'`, [id, req.params.userId]);
  if (!m) throw notFound('Team member not found.');
  if (m.last_login_at) throw badRequest('This person has already logged in.');
  await sendInvite(id, req.params.userId, req.user!.name);
  res.json({ ok: true });
});

companyRouter.delete('/team/:userId', async (req, res) => {
  const id = companyIdOf(req);
  if (req.params.userId === req.user!.id) throw badRequest('You cannot remove yourself.');
  const m = await one(`DELETE FROM company_members WHERE company_id=$1 AND user_id=$2 AND member_role<>'owner' RETURNING user_id`, [id, req.params.userId]);
  if (!m) throw notFound('Team member not found.');
  await q(`DELETE FROM users WHERE id=$1 AND role='company'`, [m.user_id]);
  res.json({ ok: true });
});

/* ---------------- Client requirements and proposals ---------------- */

companyRouter.get('/requirements', async (req, res) => {
  const id = companyIdOf(req);
  const rows = await q(
    `SELECT r.*, u.name AS client_name, cl.company_name AS client_company,
            (SELECT COUNT(*) FROM proposals p WHERE p.requirement_id=r.id) AS proposal_count,
            (SELECT json_agg(json_build_object('id', p.id, 'developerId', p.developer_id, 'developerName', d.name, 'status', p.status, 'createdAt', p.created_at)) FROM proposals p JOIN developers d ON d.id=p.developer_id WHERE p.requirement_id=r.id AND p.company_id=$1) AS mine,
            (SELECT json_agg(json_build_object('id', d.id, 'name', d.name, 'roleTitle', d.role_title, 'overlap', (SELECT COUNT(*) FROM unnest(d.skill_ids) s WHERE s = ANY(r.skill_ids)))) FROM developers d WHERE d.company_id=$1 AND d.status='listed' AND d.skill_ids && r.skill_ids) AS matching
       FROM requirements r JOIN users u ON u.id=r.client_user_id LEFT JOIN clients cl ON cl.user_id=u.id
      WHERE r.status='open' AND EXISTS (SELECT 1 FROM developers d WHERE d.company_id=$1 AND d.status='listed' AND d.skill_ids && r.skill_ids)
      ORDER BY r.created_at DESC LIMIT 100`,
    [id],
  );
  res.json({ requirements: rows.map((r) => ({ id: r.id, title: r.title, description: r.description, skills: r.skills, minYears: r.min_years, budgetPaise: r.budget_paise, budgetUnit: r.budget_unit, engagement: r.engagement, startDate: r.start_date, durationMonths: r.duration_months, createdAt: r.created_at, clientName: r.client_name, clientCompany: r.client_company, proposalCount: Number(r.proposal_count), mine: r.mine ?? [], matching: r.matching ?? [] })) });
});

companyRouter.post('/requirements/:id/proposals', async (req, res) => {
  const id = companyIdOf(req);
  const b = z.object({ developerId: z.uuid(), message: z.string().trim().min(10).max(2000), ratePaise: z.number().int().min(0).max(100000000000).optional().nullable(), rateUnit: z.enum(['month', 'hour']).default('month'), availableFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable() }).parse(req.body);
  const c = await loadCompany(id);
  if (c.status !== 'approved') throw badRequest('Proposals can be sent once your company is approved.');
  const r = await one(`SELECT r.*, u.name AS client_name, u.email AS client_email FROM requirements r JOIN users u ON u.id=r.client_user_id WHERE r.id=$1 AND r.status='open'`, [req.params.id]);
  if (!r) throw notFound('This requirement is closed.');
  const d = await one(`SELECT id, name FROM developers WHERE id=$1 AND company_id=$2 AND status='listed'`, [b.developerId, id]);
  if (!d) throw badRequest('Choose one of your listed developers.');
  const { maskContactDetails } = await import('@benchhire/shared');
  const p = await one(`INSERT INTO proposals(requirement_id, company_id, developer_id, sent_by, message, rate_paise, rate_unit, available_from) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (requirement_id, developer_id) DO NOTHING RETURNING id`, [r.id, id, d.id, req.user!.id, maskContactDetails(b.message), b.ratePaise ?? null, b.rateUnit, b.availableFrom ?? null]);
  if (!p) throw badRequest('You already proposed this developer for this requirement.');
  recordEvent(id, 'proposal', d.id, req.user!.id);
  sendLater('proposal_received', r.client_email, { name: r.client_name, companyName: c.name, developerName: d.name, title: r.title, url: `${config.publicSiteUrl}/client/requirements/${r.id}` });
  const { getNotificationSettings, notifyLater } = await import('../services/notify');
  if ((await getNotificationSettings()).notifyOnProposal) notifyLater('proposal_received', null, `${c.name} proposed ${d.name} for "${r.title}". See it: ${config.publicSiteUrl}/client/requirements/${r.id}`);
  res.status(201).json({ id: p.id });
});

export { invalidateSkills };
