import { profileScore } from './company';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import { q } from '../lib/db';
import { badRequest } from '../lib/errors';
import { allSkills, findSkillsInText, SkillRow } from './skills';
import { VISIBLE_DEV_SQL } from './developers';
import { recordSearchAppearances } from './events';

export interface ParsedQuery {
  skills: { id: number; name: string; slug: string }[];
  role: string | null;
  minYears: number | null;
  maxYears: number | null;
  text: string;
}

const ROLE_FAMILIES: Record<string, string[]> = {
  frontend: ['frontend', 'front end', 'front-end', 'ui developer', 'ui engineer', 'angular', 'react', 'vue', 'web developer'],
  backend: ['backend', 'back end', 'back-end', 'api', 'java', 'node', 'python', 'php', '.net', 'dotnet', 'golang', 'laravel', 'django', 'spring'],
  fullstack: ['full stack', 'fullstack', 'full-stack', 'mern', 'mean'],
  mobile: ['mobile', 'android', 'ios', 'flutter', 'react native', 'kotlin', 'swift'],
  devops: ['devops', 'cloud', 'sre', 'site reliability', 'aws', 'azure', 'kubernetes'],
  qa: ['qa', 'test', 'tester', 'quality', 'automation', 'sdet'],
  data: ['data engineer', 'data scientist', 'data analyst', 'machine learning', 'ml engineer', 'etl', 'power bi'],
};

const ROLE_WORDS = /(developer|engineer|programmer|architect|lead|tester|analyst|consultant|scientist)s?\b/i;

function familiesOf(text: string): Set<string> {
  const t = text.toLowerCase();
  const out = new Set<string>();
  for (const [fam, words] of Object.entries(ROLE_FAMILIES)) if (words.some((w) => t.includes(w))) out.add(fam);
  return out;
}

/** Reads the role out of a phrase or JD, e.g. "Hire Angular developer" -> "Angular developer". */
export function extractRole(text: string, skills: SkillRow[]): string | null {
  const lines = text.split(/\n|\.(?=\s)|,|;/).map((l) => l.trim()).filter(Boolean);
  // Prefer an explicit "Role: X" / "Position: X" / "Job title: X" line.
  for (const l of lines) {
    const m = l.match(/^(?:role|position|job title|designation|title)\s*[:\-]\s*(.{3,60})$/i);
    if (m) return m[1].trim();
  }
  for (const l of lines.slice(0, 15)) {
    const m = l.match(new RegExp(`((?:senior|sr\\.?|junior|jr\\.?|lead|principal|mid[- ]level)?\\s*[\\w.#+/ -]{2,40}?\\s${ROLE_WORDS.source})`, 'i'));
    if (m) {
      const role = m[1].replace(/^(?:we are |looking for |hiring |hire |need |an? )+/i, '').replace(/^(?:hire|need|looking for)\s+/i, '').trim();
      if (role.length >= 3) return role.replace(/\s+/g, ' ');
    }
  }
  if (skills.length) return `${skills[0].name} developer`;
  return null;
}

/** Reads years of experience: "5+ years", "3-5 yrs", "minimum 4 years", "senior". */
export function extractYears(text: string): { min: number | null; max: number | null } {
  const t = text.toLowerCase();
  const range = t.match(/(\d{1,2})\s*(?:\+)?\s*(?:-|to|–)\s*(\d{1,2})\s*\+?\s*(?:years|yrs|year|yr)/);
  if (range) return { min: Number(range[1]), max: Number(range[2]) };
  const single = t.match(/(?:minimum|min\.?|at least|atleast)?\s*(\d{1,2})\s*\+?\s*(?:years|yrs|year|yr)/);
  if (single) return { min: Number(single[1]), max: null };
  if (/\b(senior|sr\.?)\b/.test(t)) return { min: 5, max: null };
  if (/\b(mid[- ]?level|intermediate)\b/.test(t)) return { min: 2, max: 5 };
  if (/\b(junior|jr\.?|fresher|entry[- ]level)\b/.test(t)) return { min: 0, max: 2 };
  return { min: null, max: null };
}

export async function parseQuery(text: string): Promise<ParsedQuery> {
  const clean = text.slice(0, 20000);
  const skills = await findSkillsInText(clean);
  const years = extractYears(clean);
  return {
    skills: skills.map((s) => ({ id: s.id, name: s.name, slug: s.slug })),
    role: extractRole(clean, skills),
    minYears: years.min,
    maxYears: years.max,
    text: clean.slice(0, 500),
  };
}

export async function jdFileToText(buf: Buffer, filename: string): Promise<string> {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.txt')) return buf.toString('utf8');
  if (lower.endsWith('.pdf')) {
    if (buf.subarray(0, 5).toString() !== '%PDF-') throw badRequest('This file is not a valid PDF.');
    const parser = new PDFParse({ data: new Uint8Array(buf) });
    try {
      const r = await parser.getText();
      return r.text;
    } finally {
      await parser.destroy().catch(() => undefined);
    }
  }
  if (lower.endsWith('.docx')) {
    const r = await mammoth.extractRawText({ buffer: buf });
    return r.value;
  }
  throw badRequest('Upload a PDF, DOCX or TXT file.');
}

export function roleFit(required: string | null, devRole: string): number {
  if (!required) return 1;
  const r = required.toLowerCase().replace(/\b(senior|sr\.?|junior|jr\.?|lead|principal|mid[- ]level)\b/g, '').trim();
  const d = devRole.toLowerCase();
  const rTokens = r.split(/\s+/).filter((w) => w.length > 1 && !ROLE_WORDS.test(w));
  if (rTokens.length && rTokens.every((w) => d.includes(w))) return 1;
  const rf = familiesOf(r);
  const df = familiesOf(d);
  if ([...rf].some((f) => df.has(f))) return 0.75;
  if ((rf.has('fullstack') && (df.has('frontend') || df.has('backend'))) || (df.has('fullstack') && (rf.has('frontend') || rf.has('backend')))) return 0.6;
  return 0.3;
}

export function experienceFit(minYears: number | null, maxYears: number | null, devMonths: number): number {
  if (minYears === null) return 1;
  const y = devMonths / 12;
  if (y + 0.25 >= minYears) {
    if (maxYears !== null && y > maxYears + 3) return 0.8;
    return 1;
  }
  if (minYears === 0) return 1;
  return Math.max(0, y / minYears);
}

/**
 * Share of required skills the developer covers. A covered skill earns full credit when
 * the developer's years in it reach the years the query asks for, and at least half otherwise.
 */
export function skillFit(requiredIds: number[], devSkills: { skillId: number | null; years: number }[], minYears: number | null): number {
  if (requiredIds.length === 0) return 1;
  const want = Math.max(1, minYears ?? 2);
  let credit = 0;
  for (const id of requiredIds) {
    const have = devSkills.find((s) => s.skillId === id);
    if (have) credit += 0.5 + 0.5 * Math.min(1, (have.years ?? 0) / want);
  }
  return credit / requiredIds.length;
}

export function matchPercent(p: Pick<ParsedQuery, 'skills' | 'role' | 'minYears' | 'maxYears'>, dev: { skills: { skillId: number | null; years: number }[]; role_title: string; exp_months: number }): number {
  const s = skillFit(p.skills.map((x) => x.id), dev.skills ?? [], p.minYears);
  const r = roleFit(p.role, dev.role_title);
  const e = experienceFit(p.minYears, p.maxYears, dev.exp_months);
  return Math.round(100 * (0.6 * s + 0.2 * r + 0.2 * e));
}

export interface SearchOptions {
  limit?: number;
  level?: 'junior' | 'mid-level' | 'senior';
  skillSlug?: string;
  /** Monthly budget cap in paise. Developers with no rate set are kept. */
  maxMonthlyPaise?: number;
  /** Only developers who can start within this many days (no date set = available now). */
  availableWithinDays?: number;
  engagement?: 'full-time' | 'part-time';
  /** Only developers with the Verified badge (ID and skill test checked by our team). */
  verifiedOnly?: boolean;
  /** Only developers listed after this time (used by saved-search alerts). */
  listedSince?: Date | string;
  /** Only developers employed by these companies (city and state pages). */
  companyIds?: string[];
  /** Record search appearances for company analytics. Default true. */
  track?: boolean;
}

const LEVEL_RANGE: Record<string, [number, number]> = { junior: [0, 24], 'mid-level': [24, 60], senior: [60, 1200] };

/**
 * Ranks developers for a parsed query. Among similar matches (same 5-point band),
 * developers from stronger companies come first.
 */
export async function searchDevelopers(p: ParsedQuery, opts: SearchOptions = {}) {
  const limit = Math.min(opts.limit ?? 20, 50);
  const where: string[] = [VISIBLE_DEV_SQL];
  const params: unknown[] = [];
  if (p.skills.length) {
    params.push(p.skills.map((s) => s.id));
    where.push(`d.skill_ids && $${params.length}::int[]`);
  } else if (p.text.trim()) {
    const words = p.text.toLowerCase().replace(/\b(hire|hiring|need|looking|for|a|an|the|developer|developers|engineer|engineers|with|years?|yrs?|experience)\b/g, ' ').replace(/[^a-z0-9#.+ ]/g, ' ').trim();
    if (words) {
      params.push(words);
      where.push(`(d.search_tsv @@ plainto_tsquery('simple', $${params.length}) OR d.role_title ILIKE '%' || $${params.length} || '%')`);
    }
  }
  if (opts.skillSlug) {
    params.push(opts.skillSlug);
    where.push(`d.skill_ids && ARRAY(SELECT id FROM skills WHERE slug = $${params.length})`);
  }
  if (opts.level && LEVEL_RANGE[opts.level]) {
    const [a, b] = LEVEL_RANGE[opts.level];
    params.push(a, b);
    where.push(`d.exp_months >= $${params.length - 1} AND d.exp_months < $${params.length}`);
  }
  if (opts.maxMonthlyPaise) {
    params.push(opts.maxMonthlyPaise);
    where.push(`(d.rate_monthly_paise IS NULL OR d.rate_monthly_paise <= $${params.length})`);
  }
  if (opts.availableWithinDays !== undefined) {
    params.push(opts.availableWithinDays);
    where.push(`(COALESCE(d.available_from, current_date) <= current_date + make_interval(days => $${params.length}) )`);
  }
  if (opts.verifiedOnly) where.push('d.verified');
  if (opts.engagement) {
    params.push(opts.engagement);
    where.push(`(d.engagement = 'both' OR d.engagement = $${params.length})`);
  }
  if (opts.companyIds) {
    params.push(opts.companyIds);
    where.push(`d.company_id = ANY($${params.length}::uuid[])`);
  }
  if (opts.listedSince) {
    params.push(opts.listedSince);
    where.push(`COALESCE(d.listed_at, d.created_at) > $${params.length}`);
  }
  const rows = await q(
    `SELECT d.*, c.strength AS company_strength, c.completeness AS company_completeness, c.verified AS company_verified, ((c.featured_until IS NOT NULL AND c.featured_until > now()) OR (d.featured_until IS NOT NULL AND d.featured_until > now())) AS featured
       FROM developers d JOIN companies c ON c.id = d.company_id
      WHERE ${where.join(' AND ')}
      LIMIT 1000`,
    params,
  );
  const scored = rows.map((d) => ({ d, match: matchPercent(p, d), strength: Number(d.company_strength), featured: !!d.featured, score: profileScore(d, { verified: d.company_verified, completeness: d.company_completeness }).score }));
  // Ranking band: the match % plus a small lift (up to 3 points) for a complete profile, so a 100% profile can
  // move up one 5-point band but never past a clearly better match. The match % shown to clients is unchanged.
  // Inside a band: featured first, then higher profile score, then stronger companies.
  scored.sort((a, b) => {
    const band = Math.floor(rankPoints(b.match, b.score) / 5) - Math.floor(rankPoints(a.match, a.score) / 5);
    if (band !== 0) return band;
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    if (Math.floor(b.score / 10) !== Math.floor(a.score / 10)) return Math.floor(b.score / 10) - Math.floor(a.score / 10);
    if (b.strength !== a.strength) return b.strength - a.strength;
    if (b.match !== a.match) return b.match - a.match;
    return a.d.name.localeCompare(b.d.name);
  });
  const results = scored.slice(0, limit);
  if (opts.track !== false) recordSearchAppearances(results.map((r) => ({ company_id: r.d.company_id, id: r.d.id })));
  return { total: scored.length, results };
}

/** Match % plus up to 3 points for profile score (0-100). Used only to order results. */
export function rankPoints(match: number, profileScore: number): number {
  return match + (Math.max(0, Math.min(100, profileScore)) / 100) * 3;
}

export async function logSearch(kind: string, query: string | null, count: number, extra: { skillIds?: number[]; clientUserId?: string | null } = {}) {
  const skillIds = [...new Set(extra.skillIds ?? [])].slice(0, 20);
  await q('INSERT INTO search_log(kind, query, result_count, skill_ids, client_user_id) VALUES ($1,$2,$3,$4,$5)', [kind, query?.slice(0, 300) ?? null, count, skillIds, extra.clientUserId ?? null]).catch(() => undefined);
}

export { allSkills };
