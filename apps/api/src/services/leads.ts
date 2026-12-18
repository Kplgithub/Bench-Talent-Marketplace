import crypto from 'node:crypto';
import { config } from '../config';
import { one, q } from '../lib/db';
import { sendLater } from '../lib/email';
import { getSiteSettings } from './content';
import { serializeDeveloper } from './developers';
import { ParsedQuery, searchDevelopers } from './search';
import { resolveSkill } from './skills';
import { whatsappHook } from './whatsapp-hook';

/**
 * "Post a requirement" without an account (a lead), and the alerts that follow it:
 * - the person who posted gets an email when a new matching developer is listed,
 * - requirements posted from a client account get the same email,
 * - a developer gets an email the first time a client shortlists them.
 * Every alert also goes through the WhatsApp hook (see whatsapp-hook.ts), which sends nothing
 * until a provider is plugged in.
 */

export interface LeadInput {
  name: string;
  email: string;
  companyName: string;
  skills: string[];
  minYears: number;
  budgetPaise: number | null;
  budgetUnit: 'month' | 'hour';
  engagement: 'full-time' | 'part-time' | 'both';
  city: string | null;
  notes: string | null;
}

/** Skill names as typed -> known skills (id + canonical name). Unknown names are kept as text. */
export async function resolveSkills(names: string[]) {
  const ids: number[] = [];
  const out: string[] = [];
  const known: { id: number; name: string; slug: string }[] = [];
  for (const name of names) {
    const r = await resolveSkill(name);
    if (r && !ids.includes(r.id)) { ids.push(r.id); out.push(r.name); known.push({ id: r.id, name: r.name, slug: r.slug }); }
    else if (!r && !out.includes(name)) out.push(name);
  }
  return { ids, names: out, known };
}

function queryOf(r: { skills: string[]; min_years: number }, known: { id: number; name: string; slug: string }[]): ParsedQuery {
  const text = r.skills.join(' ');
  return { skills: known, role: r.skills[0] ? `${r.skills[0]} developer` : null, minYears: r.min_years || null, maxYears: null, text };
}

async function knownSkills(ids: number[]) {
  if (!ids.length) return [];
  return q<{ id: number; name: string; slug: string }>('SELECT id, name, slug FROM skills WHERE id = ANY($1::int[])', [ids]);
}

/** Developers that match a lead or requirement right now (only listed developers of approved companies). */
export async function matchesFor(r: { skills: string[]; skill_ids: number[]; min_years: number; budget_paise: number | null; budget_unit: string; engagement: string }, opts: { limit?: number; listedSince?: Date | string } = {}) {
  const known = await knownSkills(r.skill_ids);
  if (!known.length && !r.skills.length) return { total: 0, results: [] };
  return searchDevelopers(queryOf(r, known), {
    limit: opts.limit ?? 12,
    maxMonthlyPaise: r.budget_paise && r.budget_unit === 'month' ? r.budget_paise : undefined,
    engagement: r.engagement === 'both' ? undefined : (r.engagement as 'full-time' | 'part-time'),
    listedSince: opts.listedSince,
    track: false,
  });
}

export const leadTitle = (skills: string[], minYears: number) => `${skills.slice(0, 3).join(', ')} developer${minYears ? `, ${minYears}+ years` : ''}`;

/** Signed link to turn alerts off, for leads and client requirements alike. */
export function stopSig(kind: 'lead' | 'req', id: string) {
  return crypto.createHmac('sha256', config.jwtSecret).update(`alerts:${kind}:${id}`).digest('hex').slice(0, 32);
}
export const stopUrl = (kind: 'lead' | 'req', id: string) => `${config.publicSiteUrl}/post-requirement/alerts?k=${kind}&id=${id}&s=${stopSig(kind, id)}`;
export const matchesUrl = (token: string) => `${config.publicSiteUrl}/post-requirement/matches/${token}`;

const money = (paise: number | null, unit: string) => (paise ? `Rs ${Math.round(paise / 100).toLocaleString('en-IN')} per ${unit}` : 'Not given');

export async function createLead(b: LeadInput) {
  const s = await resolveSkills(b.skills);
  const row = await one(
    `INSERT INTO requirement_leads(name, email, company_name, skills, skill_ids, min_years, budget_paise, budget_unit, engagement, city, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [b.name, b.email.toLowerCase(), b.companyName, s.names, s.ids, b.minYears, b.budgetPaise, b.budgetUnit, b.engagement, b.city, b.notes],
  );
  const { total, results } = await matchesFor(row, { limit: 12 });
  await q('UPDATE requirement_leads SET match_count=$2 WHERE id=$1', [row.id, total]);
  const title = leadTitle(s.names, b.minYears);
  sendLater('lead_received', row.email, { name: b.name, companyName: b.companyName, title, count: total, matchesUrl: matchesUrl(row.token), signupUrl: `${config.publicSiteUrl}/signup?role=client`, stopUrl: stopUrl('lead', row.id) });
  const admins = await q(`SELECT email FROM users WHERE role='admin' AND status='active' AND ('*' = ANY(permissions) OR 'clients' = ANY(permissions))`);
  const adminVars = { name: b.name, email: row.email, companyName: b.companyName, title, years: b.minYears, budget: money(b.budgetPaise, b.budgetUnit), city: b.city || 'Not given', notes: b.notes || 'None', count: total, adminUrl: `${config.adminSiteUrl}/admin/leads` };
  for (const a of admins) sendLater('lead_admin', a.email, adminVars);
  return { lead: row, total, results };
}

export async function leadByToken(token: string) {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return null;
  return one('SELECT * FROM requirement_leads WHERE token=$1', [token]);
}

export const shapeMatches = (results: { d: any; match: number }[]) => results.map((r) => serializeDeveloper('visitor', r.d, null, { isOwner: false, matchPercent: r.match }));

export function shapeLeadPublic(l: any) {
  return { title: leadTitle(l.skills, l.min_years), name: l.name, companyName: l.company_name, skills: l.skills, minYears: l.min_years, budgetPaise: l.budget_paise, budgetUnit: l.budget_unit, engagement: l.engagement, city: l.city, alerts: l.alerts, createdAt: l.created_at };
}

export async function setAlerts(kind: 'lead' | 'req', id: string, sig: string, on: boolean) {
  const want = stopSig(kind, id);
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return false;
  const table = kind === 'lead' ? 'requirement_leads' : 'requirements';
  const r = await one(`UPDATE ${table} SET alerts=$2, last_alerted_at = CASE WHEN $2 THEN now() ELSE last_alerted_at END WHERE id=$1 RETURNING id`, [id, on]);
  return !!r;
}

function devLines(results: { d: any; match: number }[]) {
  return results.map((r) => `- ${r.d.name}, ${r.d.role_title}, ${Math.round(r.d.exp_months / 12)} yrs, match ${r.match}%: ${config.publicSiteUrl}/developers/${r.d.id}`).join('\n');
}

/**
 * Runs every few minutes. For each lead and open client requirement with alerts on, finds developers
 * listed since the last run and emails them. The time is moved forward before searching, so a
 * developer is never sent twice.
 */
export async function sendRequirementAlerts() {
  let sent = 0;
  const leads = await q(`SELECT * FROM requirement_leads WHERE alerts AND status <> 'closed' AND created_at > now() - interval '180 days'`);
  for (const l of leads) {
    const since = l.last_alerted_at;
    await q('UPDATE requirement_leads SET last_alerted_at=now() WHERE id=$1', [l.id]);
    const { results } = await matchesFor(l, { limit: 10, listedSince: since });
    if (!results.length) continue;
    const title = leadTitle(l.skills, l.min_years);
    sendLater('requirement_match_alert', l.email, { name: l.name, title, count: results.length, developers: devLines(results), matchesUrl: matchesUrl(l.token), stopUrl: stopUrl('lead', l.id) });
    whatsappHook('requirement_match_alert', { email: l.email }, `${results.length} new developer(s) for ${title}: ${matchesUrl(l.token)}`);
    sent++;
  }
  const reqs = await q(`SELECT r.*, u.name AS client_name, u.email AS client_email FROM requirements r JOIN users u ON u.id=r.client_user_id WHERE r.alerts AND r.status='open' AND u.status='active'`);
  for (const r of reqs) {
    const since = r.last_alerted_at;
    await q('UPDATE requirements SET last_alerted_at=now() WHERE id=$1', [r.id]);
    const { results } = await matchesFor(r, { limit: 10, listedSince: since });
    if (!results.length) continue;
    const url = `${config.publicSiteUrl}/client/requirements/${r.id}`;
    sendLater('requirement_match_alert', r.client_email, { name: r.client_name, title: r.title, count: results.length, developers: devLines(results), matchesUrl: url, stopUrl: stopUrl('req', r.id) });
    whatsappHook('requirement_match_alert', { userId: r.client_user_id, email: r.client_email }, `${results.length} new developer(s) for ${r.title}: ${url}`);
    sent++;
  }
  return { sent };
}

/** Emails the developer the first time a client shortlists them. The client stays anonymous. */
export async function alertDeveloperShortlisted(clientUserId: string, developerId: string) {
  const first = await one('UPDATE shortlists SET developer_alerted_at=now() WHERE client_user_id=$1 AND developer_id=$2 AND developer_alerted_at IS NULL RETURNING developer_id', [clientUserId, developerId]);
  if (!first) return;
  const d = await one('SELECT d.name, d.email, d.role_title, c.name AS company_name FROM developers d JOIN companies c ON c.id=d.company_id WHERE d.id=$1', [developerId]);
  if (!d?.email) return;
  sendLater('developer_shortlisted', d.email, { name: d.name, roleTitle: d.role_title, companyName: d.company_name });
  const site = await getSiteSettings();
  whatsappHook('developer_shortlisted', { email: d.email }, `${d.name}, a client shortlisted your profile on ${site.siteName}.`);
}
