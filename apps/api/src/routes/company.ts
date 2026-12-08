import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import { z } from 'zod';
import { unzipSync, strFromU8 } from 'fflate';
import { companyIdOf, requireRole } from '../lib/auth';
import { one, q, tx } from '../lib/db';
import { badRequest, notFound } from '../lib/errors';
import { deleteFile, getFile, MIME, newKey, putFile, sniff } from '../lib/storage';
import { sendLater } from '../lib/email';
import { peid } from '../services/peid';
import { allSkills, invalidateSkills, resolveSkill } from '../services/skills';
import { devForOwner, refreshSearchVector } from '../services/developers';
import { developerComplete, recomputeCompany } from '../services/company';
import { createSlotOrder, listDeveloper, markHired, slotSummary } from '../services/billing';
import { getBilling } from '../lib/settings';
import { razorpay } from '../services/razorpay';

export const companyRouter = Router();
companyRouter.use(requireRole('company'));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });

/* ---------------- Profile ---------------- */

async function loadCompany(id: string) {
  const c = await one('SELECT * FROM companies WHERE id=$1', [id]);
  if (!c) throw notFound();
  return c;
}

function ownCompany(c: any) {
  return {
    id: c.id, name: c.name, slug: c.slug, contactPerson: c.contact_person, workEmail: c.work_email, phone: c.phone, linkedinUrl: c.linkedin_url,
    hasLogo: !!c.logo_key, about: c.about, website: c.website, location: c.location, teamSize: c.team_size, technologies: c.technologies,
    yearsInBusiness: c.years_in_business, status: c.status, verified: c.verified, completeness: c.completeness,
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
  res.json({ company: ownCompany(c), slots, developers: { listed: Number(counts?.listed ?? 0), hired: Number(counts?.hired ?? 0), unlisted: Number(counts?.unlisted ?? 0) }, unreadThreads: Number(unread?.n ?? 0) });
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  contactPerson: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(8).max(20).optional(),
  linkedinUrl: z.string().trim().max(300).optional().nullable(),
  about: z.string().trim().max(3000).optional().nullable(),
  website: z.string().trim().max(300).optional().nullable(),
  location: z.string().trim().max(150).optional().nullable(),
  teamSize: z.string().trim().max(50).optional().nullable(),
  technologies: z.array(z.string().trim().min(1).max(50)).max(40).optional(),
  yearsInBusiness: z.number().int().min(0).max(100).optional().nullable(),
});

companyRouter.put('/me', async (req, res) => {
  const id = companyIdOf(req);
  const b = profileSchema.parse(req.body);
  const map: Record<string, string> = { name: 'name', contactPerson: 'contact_person', phone: 'phone', linkedinUrl: 'linkedin_url', about: 'about', website: 'website', location: 'location', teamSize: 'team_size', technologies: 'technologies', yearsInBusiness: 'years_in_business' };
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

/* ---------------- Developers ---------------- */

const skillInput = z.object({ name: z.string().trim().min(1).max(60), years: z.number().min(0).max(50) });
const developerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  mobile: z.string().trim().min(8).max(20).optional().nullable(),
  email: z.email().max(200).optional().nullable(),
  peid: z.string().trim().max(40).optional().nullable(),
  roleTitle: z.string().trim().min(2).max(100),
  expYears: z.number().int().min(0).max(50),
  expMonthsPart: z.number().int().min(0).max(11).default(0),
  skills: z.array(skillInput).min(1).max(40),
  education: z.array(z.object({ degree: z.string().trim().min(1).max(150), institute: z.string().trim().max(200).default(''), year: z.string().trim().max(10).default('') })).max(10).default([]),
  workExperience: z.array(z.object({ employer: z.string().trim().min(1).max(150), role: z.string().trim().max(100).default(''), from: z.string().trim().max(20).default(''), to: z.string().trim().max(20).default('') })).max(20).default([]),
  projects: z.array(z.object({ name: z.string().trim().min(1).max(150), description: z.string().trim().max(2000).default(''), technologies: z.array(z.string().trim().max(50)).max(30).default([]) })).max(30).default([]),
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

async function saveDeveloper(companyId: string, id: string | null, b: z.infer<typeof developerSchema>) {
  const { skills, ids } = await normalizeSkills(b.skills);
  const expMonths = b.expYears * 12 + b.expMonthsPart;
  if (b.peid) {
    const clash = await one('SELECT id, company_id FROM developers WHERE peid=$1 AND status<>$2', [b.peid, 'removed']);
    if (clash && clash.id !== id) throw badRequest(clash.company_id === companyId ? 'A developer with this PEID is already in your list.' : 'This PEID is already listed by another company.', 'peid_taken');
  }
  const params = [companyId, b.name, b.mobile ?? null, b.email ?? null, b.peid || null, b.roleTitle, expMonths, JSON.stringify(skills), ids, JSON.stringify(b.education), JSON.stringify(b.workExperience), JSON.stringify(b.projects)];
  let row;
  if (id) {
    row = await one(
      `UPDATE developers SET name=$2, mobile=$3, email=$4, peid=$5, role_title=$6, exp_months=$7, skills=$8, skill_ids=$9, education=$10, work_experience=$11, projects=$12, updated_at=now()
        WHERE id=$13 AND company_id=$1 RETURNING *`,
      [...params, id],
    );
    if (!row) throw notFound('Developer not found.');
  } else {
    row = await one(
      `INSERT INTO developers(company_id, name, mobile, email, peid, role_title, exp_months, skills, skill_ids, education, work_experience, projects)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      params,
    );
  }
  await q('UPDATE developers SET profile_complete=$2 WHERE id=$1', [row.id, developerComplete(row)]);
  await refreshSearchVector(row.id);
  await recomputeCompany(companyId);
  return (await one('SELECT * FROM developers WHERE id=$1', [row.id]))!;
}

const DEV_WITH_SLOT = `SELECT d.*, s.starts_at AS slot_starts_at, s.ends_at AS slot_ends_at FROM developers d LEFT JOIN slots s ON s.developer_id=d.id AND s.status='active'`;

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
  const created = await peid.createPeid({ name: d.name, email: d.email, mobile: d.mobile, roleTitle: d.role_title });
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
    'name,email,mobile,peid,role_title,experience_years,skills,education,projects\n' +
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
        name: rowName, email: col(r, 'email') || null, mobile: col(r, 'mobile') || null, peid: col(r, 'peid') || null,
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
  const [b, slots, active, orders, invoices, refunds, ledger] = await Promise.all([
    getBilling(),
    slotSummary(id),
    q(`SELECT s.id, s.starts_at, s.ends_at, s.price_paise, d.name AS developer_name, d.id AS developer_id FROM slots s LEFT JOIN developers d ON d.id=s.developer_id WHERE s.company_id=$1 AND s.status='active' ORDER BY s.ends_at`, [id]),
    q(`SELECT id, slots, unit_price_paise, amount_paise, status, razorpay_order_id, razorpay_payment_id, created_at, paid_at FROM orders WHERE company_id=$1 ORDER BY created_at DESC LIMIT 100`, [id]),
    q(`SELECT i.id, i.number, i.amount_paise, i.issued_at, o.slots FROM invoices i JOIN orders o ON o.id=i.order_id WHERE i.company_id=$1 ORDER BY i.issued_at DESC LIMIT 100`, [id]),
    q(`SELECT r.id, r.amount_paise, r.percent, r.status, r.created_at, r.processed_at, d.name AS developer_name, s.starts_at, s.ends_at FROM refunds r JOIN slots s ON s.id=r.slot_id LEFT JOIN developers d ON d.id=s.developer_id WHERE r.company_id=$1 ORDER BY r.created_at DESC LIMIT 100`, [id]),
    q(`SELECT kind, amount_paise, note, created_at FROM ledger_entries WHERE company_id=$1 ORDER BY created_at DESC LIMIT 200`, [id]),
  ]);
  res.json({
    pricePerDeveloperPaise: b.pricePerDeveloperPaise, refundPercent: b.refundPercent, listingDays: b.listingDays, gstPercent: b.gstPercent, maxSlotsPerPurchase: b.maxSlotsPerPurchase,
    slots, activeListings: active.map((s) => ({ id: s.id, developerId: s.developer_id, developerName: s.developer_name, startsAt: s.starts_at, endsAt: s.ends_at, pricePaise: s.price_paise })),
    orders: orders.map((o) => ({ id: o.id, slots: o.slots, unitPricePaise: o.unit_price_paise, amountPaise: o.amount_paise, status: o.status, razorpayOrderId: o.razorpay_order_id, paymentId: o.razorpay_payment_id, createdAt: o.created_at, paidAt: o.paid_at })),
    invoices: invoices.map((i) => ({ id: i.id, number: i.number, amountPaise: i.amount_paise, issuedAt: i.issued_at, slots: i.slots })),
    refunds: refunds.map((r) => ({ id: r.id, amountPaise: r.amount_paise, percent: r.percent, status: r.status, createdAt: r.created_at, processedAt: r.processed_at, developerName: r.developer_name, startsAt: r.starts_at, endsAt: r.ends_at })),
    ledger: ledger.map((l) => ({ kind: l.kind, amountPaise: l.amount_paise, note: l.note, createdAt: l.created_at })),
    paymentsMock: razorpay.mock,
  });
});

companyRouter.post('/billing/orders', async (req, res) => {
  const id = companyIdOf(req);
  const { slots } = z.object({ slots: z.number().int().min(1) }).parse(req.body);
  const c = await loadCompany(id);
  const o = await createSlotOrder(id, slots);
  res.status(201).json({
    order: { id: o.id, razorpayOrderId: o.razorpay_order_id, amountPaise: o.amount_paise, slots: o.slots, currency: o.currency },
    checkout: { keyId: razorpay.keyId, mock: razorpay.mock, name: c.name, email: c.work_email, contact: c.phone },
  });
});

companyRouter.get('/billing/invoices/:id', async (req, res) => {
  const id = companyIdOf(req);
  const inv = await one(`SELECT i.*, o.slots, o.razorpay_payment_id, o.paid_at FROM invoices i JOIN orders o ON o.id=i.order_id WHERE i.id=$1 AND i.company_id=$2`, [req.params.id, id]);
  if (!inv) throw notFound('Invoice not found.');
  res.json({ invoice: { id: inv.id, number: inv.number, amountPaise: inv.amount_paise, issuedAt: inv.issued_at, paidAt: inv.paid_at, paymentId: inv.razorpay_payment_id, ...inv.data } });
});

/* ---------------- Reviews received ---------------- */

companyRouter.get('/reviews', async (req, res) => {
  const id = companyIdOf(req);
  const c = await loadCompany(id);
  const rows = await q(`SELECT r.id, r.rating, r.title, r.body, r.status, r.created_at, u.name AS client_name FROM reviews r JOIN users u ON u.id=r.client_user_id WHERE r.company_id=$1 AND r.status<>'removed' ORDER BY r.created_at DESC`, [id]);
  res.json({ ratingAvg: Number(c.rating_avg), reviewCount: c.review_count, reviews: rows.map((r) => ({ id: r.id, rating: r.rating, title: r.title, body: r.body, status: r.status, createdAt: r.created_at, clientName: r.client_name })) });
});

export { invalidateSkills };
