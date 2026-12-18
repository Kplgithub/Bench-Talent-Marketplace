import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { checkWorkEmail, EXPERIENCE_LEVELS, findResource, maskContactDetails } from '@benchhire/shared';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config';
import { one, q } from '../lib/db';
import { badRequest, notFound } from '../lib/errors';
import { getContent, getSiteSettings } from '../services/content';
import { getBilling } from '../lib/settings';
import { allSkills } from '../services/skills';
import { jdFileToText, logSearch, parseQuery, searchDevelopers } from '../services/search';
import { serializeDeveloper, VISIBLE_DEV_SQL } from '../services/developers';
import { buildBreakdown, reviewSummaries, reviewSummary } from '../services/review-sources';
import { publicLogoWall } from '../services/homepage-logos';
import { monoLogo } from '../services/logo-mono';
import { createLead, leadByToken, matchesFor, setAlerts, shapeLeadPublic, shapeMatches } from '../services/leads';
import { recordVisit, validVisitId } from '../services/site-analytics';
import { citiesForLevel, citiesForSkill, findPlace, LEVELS, levelCitySummary, skillCityIndexable, skillStateIndexable, indexablePlaces, placeDirectory, placeSummary, skillPlaceSummary, type LevelSlug } from '../services/places';
import { landingFor } from '../services/skill-copy';
import { cityBySlug, citiesInState, stateBySlug } from '@benchhire/shared';

export const publicRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

/* ---------------- Site, content, stats ---------------- */

publicRouter.get('/site', async (req, res) => {
  const [site, footer, skills, billing] = await Promise.all([getSiteSettings(), getContent('footer'), allSkills(), getBilling()]);
  res.json({
    site,
    footer,
    landingSkills: skills.filter((s) => s.has_landing).map((s) => ({ name: s.name, slug: s.slug })),
    popularSkills: skills.filter((s) => s.is_popular).map((s) => ({ name: s.name, slug: s.slug })),
    topCities: (await placeDirectory()).cities.filter((c) => c.companies > 0).sort((a, b) => b.developers - a.developers || b.companies - a.companies).slice(0, 12).map((c) => ({ name: c.name, slug: c.slug })),
    pricing: {
      pricePerDeveloperPaise: billing.pricePerDeveloperPaise, refundPercent: billing.refundPercent, listingDays: billing.listingDays, gstPercent: billing.gstPercent, maxSlotsPerPurchase: billing.maxSlotsPerPurchase,
      hireFeePaise: billing.clientHireChargeEnabled ? Math.max(0, billing.clientHireChargePaise) : 0,
      unlockPricePaise: billing.unlockPricePaise ?? billing.pricePerDeveloperPaise,
    },
  });
});

publicRouter.get('/stats', async (_req, res) => {
  const r = await one<{ developers: string; companies: string; skills: string }>(
    `SELECT (SELECT COUNT(*) FROM developers d JOIN companies c ON c.id=d.company_id WHERE ${VISIBLE_DEV_SQL}) AS developers,
            (SELECT COUNT(*) FROM companies WHERE status='approved') AS companies,
            (SELECT COUNT(DISTINCT s) FROM developers d JOIN companies c ON c.id=d.company_id, unnest(d.skill_ids) s WHERE ${VISIBLE_DEV_SQL}) AS skills`,
  );
  res.json({ developers: Number(r?.developers ?? 0), companies: Number(r?.companies ?? 0), skills: Number(r?.skills ?? 0) });
});

publicRouter.get('/content/:key', async (req, res) => {
  const key = req.params.key;
  if (!['home', 'faq', 'footer', 'testimonials', 'legal'].includes(key)) throw notFound();
  res.json(await getContent(key));
});

publicRouter.get('/home', async (req, res) => {
  const [home, faq, testimonials, stats, featured, topCompanies, reviews, skills, skillCounts, roleCounts, cities, spotlight, logoWall, wallCompanies] = await Promise.all([
    getContent('home'),
    getContent('faq'),
    getContent('testimonials'),
    one<{ developers: string; companies: string; skills: string }>(
      `SELECT (SELECT COUNT(*) FROM developers d JOIN companies c ON c.id=d.company_id WHERE ${VISIBLE_DEV_SQL}) AS developers,
              (SELECT COUNT(*) FROM companies WHERE status='approved') AS companies,
              (SELECT COUNT(DISTINCT s) FROM developers d JOIN companies c ON c.id=d.company_id, unnest(d.skill_ids) s WHERE ${VISIBLE_DEV_SQL}) AS skills`,
    ),
    q(`SELECT d.* FROM developers d JOIN companies c ON c.id=d.company_id WHERE ${VISIBLE_DEV_SQL} AND d.profile_complete ORDER BY c.strength DESC, d.updated_at DESC LIMIT 6`),
    q(`SELECT c.id, c.name, c.slug, c.rating_avg, c.review_count, c.verified, c.technologies, c.featured_until, c.location, c.logo_key, c.about,
              (SELECT COUNT(*) FROM developers d WHERE d.company_id=c.id AND d.status='listed') AS developer_count
         FROM companies c WHERE c.status='approved' ORDER BY (c.featured_until IS NOT NULL AND c.featured_until > now()) DESC, c.strength DESC, c.name LIMIT 12`),
    q(`SELECT r.rating, r.title, r.body, r.created_at, c.name AS company_name, c.slug AS company_slug, u.name AS client_name, cl.company_name AS client_company
         FROM reviews r JOIN companies c ON c.id=r.company_id JOIN users u ON u.id=r.client_user_id LEFT JOIN clients cl ON cl.user_id=u.id
        WHERE ${APPROVED_REVIEW_SQL} ORDER BY r.created_at DESC LIMIT 6`),
    allSkills(),
    q(`SELECT s.id, s.name, s.slug, COUNT(*) AS n FROM skills s JOIN developers d ON s.id = ANY(d.skill_ids) JOIN companies c ON c.id=d.company_id WHERE ${VISIBLE_DEV_SQL} GROUP BY s.id ORDER BY n DESC, s.name LIMIT 16`),
    q(`SELECT k.slug, COUNT(d.id) AS n
         FROM (VALUES ('frontend', 'front|angular|react|vue|ui '), ('backend', 'back|java|\\.net|dotnet|node|python|php|laravel|spring|api'), ('full-stack', 'full.?stack|mern|mean'),
                      ('mobile', 'mobile|flutter|android|ios|react native'), ('qa', 'qa|test|automation|sdet'), ('devops', 'devops|cloud|sre|platform|infra'), ('data', 'data|etl|analytics|bi ')) AS k(slug, pattern)
         LEFT JOIN (developers d JOIN companies c ON c.id=d.company_id AND ${VISIBLE_DEV_SQL}) ON d.role_title ~* k.pattern
         GROUP BY k.slug`),
    q(`SELECT c.location, COUNT(DISTINCT c.id) AS companies, COUNT(d.id) FILTER (WHERE d.status='listed') AS developers
         FROM companies c LEFT JOIN developers d ON d.company_id=c.id WHERE c.status='approved' AND c.location IS NOT NULL AND c.location<>'' GROUP BY c.location ORDER BY developers DESC, companies DESC, c.location LIMIT 12`),
    one(`SELECT c.*, (SELECT COUNT(*) FROM developers d WHERE d.company_id=c.id AND d.status='listed') AS developer_count FROM companies c WHERE c.status='approved' ORDER BY c.strength DESC, c.name LIMIT 1`),
    publicLogoWall(),
    // Companies the admin ticked for the homepage; until any are ticked, the strongest companies that have a logo.
    q(`SELECT c.id, c.name, c.slug, c.verified, c.logo_key FROM companies c WHERE c.status='approved' AND c.logo_key IS NOT NULL
          AND (c.on_homepage OR NOT EXISTS (SELECT 1 FROM companies x WHERE x.on_homepage AND x.status='approved' AND x.logo_key IS NOT NULL))
        ORDER BY c.on_homepage DESC, (c.featured_until IS NOT NULL AND c.featured_until > now()) DESC, c.strength DESC, c.name LIMIT 16`),
  ]);
  res.json({
    content: home,
    faq,
    testimonials,
    stats: { developers: Number(stats?.developers ?? 0), companies: Number(stats?.companies ?? 0), skills: Number(stats?.skills ?? 0) },
    featured: featured.map((d) => serializeDeveloper('visitor', d, null, { isOwner: false })),
    topCompanies: topCompanies.map((c) => ({ ...publicCompany(c), about: typeof c.about === 'string' ? (c.about.length > 150 ? c.about.slice(0, c.about.lastIndexOf(' ', 150)) + '…' : c.about) : null })),
    reviews: reviews.map(publicReview),
    reviewStats: await reviewStats(),
    popularSkills: skills.filter((s) => s.is_popular).map((s) => ({ name: s.name, slug: s.slug })),
    landingSkills: skills.filter((s) => s.has_landing).map((s) => ({ name: s.name, slug: s.slug })),
    levels: EXPERIENCE_LEVELS,
    skillCounts: skillCounts.map((r) => ({ name: r.name, slug: r.slug, count: Number(r.n) })),
    roleCounts: Object.fromEntries(roleCounts.map((r) => [r.slug, Number(r.n)])),
    cities: cities.map((r) => ({ location: r.location, companies: Number(r.companies), developers: Number(r.developers) })),
    logoWall,
    wallCompanies: wallCompanies.map((c) => ({ id: c.id, name: c.name, slug: c.slug, verified: c.verified, hasLogo: true })),
    spotlight: spotlight ? { ...publicCompany(spotlight), about: spotlight.about, location: spotlight.location, teamSize: spotlight.team_size, yearsInBusiness: spotlight.years_in_business, hasLogo: !!spotlight.logo_key } : null,
  });
});

/** Light parse of a search phrase or pasted JD: skills, role and years, without running the search. Used by the homepage demo. */
publicRouter.post('/search/parse', async (req, res) => {
  const { text } = z.object({ text: z.string().max(20000) }).parse(req.body);
  const parsed = await parseQuery(text);
  res.json({ parsed: { skills: parsed.skills.map((s) => ({ name: s.name, slug: s.slug })), role: parsed.role, minYears: parsed.minYears, maxYears: parsed.maxYears } });
});

/* ---------------- Client reviews (only reviews the admin approved, for approved companies) ---------------- */

const APPROVED_REVIEW_SQL = `r.status='approved' AND c.status='approved'`;

function publicReview(r: any) {
  return { rating: r.rating, title: r.title, body: r.body, createdAt: r.created_at, companyName: r.company_name, companySlug: r.company_slug, clientName: firstNameInitial(r.client_name), clientCompany: r.client_company };
}

async function reviewStats() {
  const rows = await q<{ rating: number; n: string }>(`SELECT r.rating, COUNT(*) AS n FROM reviews r JOIN companies c ON c.id=r.company_id WHERE ${APPROVED_REVIEW_SQL} GROUP BY r.rating`);
  const byStar: Record<string, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let count = 0, sum = 0;
  for (const r of rows) { byStar[r.rating] = Number(r.n); count += Number(r.n); sum += r.rating * Number(r.n); }
  return { count, average: count ? Math.round((sum / count) * 10) / 10 : 0, byStar };
}

publicRouter.get('/reviews', async (req, res) => {
  const p = z.object({ rating: z.coerce.number().int().min(1).max(5).optional().catch(undefined), page: z.coerce.number().int().min(1).max(1000).catch(1).default(1) }).parse(req.query);
  const perPage = 12;
  const where = `${APPROVED_REVIEW_SQL}${p.rating ? ' AND r.rating = $1' : ''}`;
  const args = p.rating ? [p.rating] : [];
  const [rows, total, stats] = await Promise.all([
    q(`SELECT r.rating, r.title, r.body, r.created_at, c.name AS company_name, c.slug AS company_slug, u.name AS client_name, cl.company_name AS client_company
         FROM reviews r JOIN companies c ON c.id=r.company_id JOIN users u ON u.id=r.client_user_id LEFT JOIN clients cl ON cl.user_id=u.id
        WHERE ${where} ORDER BY r.created_at DESC LIMIT ${perPage} OFFSET ${(p.page - 1) * perPage}`, args),
    one<{ n: string }>(`SELECT COUNT(*) AS n FROM reviews r JOIN companies c ON c.id=r.company_id WHERE ${where}`, args),
    reviewStats(),
  ]);
  const n = Number(total?.n ?? 0);
  res.set('Cache-Control', 'public, max-age=60');
  res.json({ reviews: rows.map(publicReview), total: n, page: p.page, pages: Math.max(1, Math.ceil(n / perPage)), rating: p.rating ?? null, stats });
});

function firstNameInitial(name: string) {
  const [first, ...rest] = name.trim().split(/\s+/);
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
}

export function publicCompany(c: any) {
  return {
    id: c.id, name: c.name, slug: c.slug, ratingAvg: Number(c.rating_avg), reviewCount: c.review_count, verified: c.verified,
    technologies: c.technologies ?? [], developerCount: Number(c.developer_count ?? 0),
    ...(c.logo_key ? { hasLogo: true } : {}), ...(c.location !== undefined ? { location: c.location } : {}),
    featured: !!(c.featured_until && new Date(c.featured_until).getTime() > Date.now()),
  };
}

/* ---------------- Skills and landing pages ---------------- */

publicRouter.get('/skills', async (_req, res) => {
  const skills = await allSkills();
  res.json(skills.map((s) => ({ id: s.id, name: s.name, slug: s.slug, isPopular: s.is_popular, hasLanding: s.has_landing })));
});

/** Every skill has a page. Skills without written copy use the shared copy; see indexable. */
publicRouter.get('/landing/skill/:slug', async (req, res) => {
  const s = await one('SELECT * FROM skills WHERE slug=$1', [req.params.slug]);
  if (!s) throw notFound();
  const parsed = await parseQuery(`${s.name} developer`);
  const { results, total } = await searchDevelopers(parsed, { limit: 12, skillSlug: s.slug });
  const related = (await allSkills()).filter((x) => x.has_landing && x.slug !== s.slug).slice(0, 12);
  res.json({
    skill: { name: s.name, slug: s.slug },
    landing: landingFor(s),
    indexable: s.has_landing || total > 0,
    total,
    developers: results.map((r) => serializeDeveloper('visitor', r.d, null, { isOwner: false, matchPercent: r.match })),
    related: related.map((x) => ({ name: x.name, slug: x.slug })),
    cities: await citiesForSkill(s.id),
  });
});

/** "Hire <skill> developers in <city or state>". Indexable only when the place has enough listed developers with the skill. */
publicRouter.get('/landing/skill/:slug/:place', async (req, res) => {
  const place = findPlace(req.params.place);
  const s = place ? await one('SELECT * FROM skills WHERE slug=$1', [req.params.slug]) : null;
  if (!s || !place) throw notFound();
  const sum = await skillPlaceSummary(s.id, place);
  const parsed = await parseQuery(`${s.name} developer`);
  const { results } = sum.companyIds.length ? await searchDevelopers(parsed, { limit: 12, skillSlug: s.slug, companyIds: sum.companyIds }) : { results: [] };
  const L = landingFor(s);
  const { companyIds: _ids, ...rest } = sum;
  const P = place.kind === 'city'
    ? { kind: 'city' as const, slug: place.city.slug, name: place.city.name, note: place.city.note, areas: place.city.areas, work: place.city.work, state: place.city.state ? { slug: place.city.state, name: stateBySlug(place.city.state)!.name } : null }
    : { kind: 'state' as const, slug: place.state.slug, name: place.state.name, note: place.state.note, areas: [] as string[], work: [] as string[], state: null };
  res.json({
    skill: { name: s.name, slug: s.slug, tagline: L.tagline, lookFor: L.sections?.[1]?.bullets ?? [] },
    place: P,
    indexable: place.kind === 'city' ? skillCityIndexable(s.has_landing, sum.developerCount) : skillStateIndexable(s.has_landing, sum.developerCount, sum.spread),
    ...rest,
    developers: results.map((r) => serializeDeveloper('visitor', r.d, null, { isOwner: false })),
  });
});

/** "Senior developers in Pune". Indexable when the city has a listed developer at that level. */
publicRouter.get('/landing/level/:slug/:city', async (req, res) => {
  const city = cityBySlug(req.params.city);
  const level = req.params.slug as LevelSlug;
  if (!city || !(level in LEVELS)) throw notFound();
  const sum = await levelCitySummary(level, city);
  const parsed = await parseQuery('');
  const { results } = sum.companyIds.length ? await searchDevelopers({ ...parsed, minYears: null }, { limit: 12, level, companyIds: sum.companyIds }) : { results: [] };
  const { companyIds: _ids, ...rest } = sum;
  res.json({
    level: { slug: level, ...LEVELS[level] },
    city: { slug: city.slug, name: city.name, note: city.note, areas: city.areas, work: city.work, state: city.state ? { slug: city.state, name: stateBySlug(city.state)!.name } : null },
    indexable: sum.developerCount > 0,
    ...rest,
    developers: results.map((r) => serializeDeveloper('visitor', r.d, null, { isOwner: false })),
  });
});

/* ---------------- City and state pages ---------------- */

publicRouter.get('/places', async (_req, res) => {
  res.json(await placeDirectory());
});

publicRouter.get('/landing/place/:slug', async (req, res) => {
  const place = findPlace(req.params.slug);
  if (!place) throw notFound();
  const sum = await placeSummary(place);
  const parsed = await parseQuery('');
  const { results } = sum.companyIds.length ? await searchDevelopers(parsed, { limit: 6, companyIds: sum.companyIds }) : { results: [] };
  const { companyIds: _ids, ...rest } = sum;
  const base = place.kind === 'city'
    ? { kind: 'city' as const, slug: place.city.slug, name: place.city.name, note: place.city.note, areas: place.city.areas, work: place.city.work, aliases: place.city.aliases, state: place.city.state ? { slug: place.city.state, name: stateBySlug(place.city.state)!.name } : null }
    : { kind: 'state' as const, slug: place.state.slug, name: place.state.name, note: place.state.note, areas: [], work: [], aliases: [], state: null, cityCount: citiesInState(place.state.slug).length };
  res.json({
    place: base,
    indexable: sum.companyCount > 0,
    ...rest,
    developers: results.map((r) => serializeDeveloper('visitor', r.d, null, { isOwner: false })),
  });
});

publicRouter.get('/landing/level/:slug', async (req, res) => {
  const level = EXPERIENCE_LEVELS.find((l) => l.slug === req.params.slug);
  if (!level) throw notFound();
  const parsed = await parseQuery('');
  const { results, total } = await searchDevelopers({ ...parsed, minYears: null }, { limit: 12, level: level.slug });
  res.json({ level, total, developers: results.map((r) => serializeDeveloper('visitor', r.d, null, { isOwner: false })), cities: await citiesForLevel(level.slug as LevelSlug) });
});

/* ---------------- Search ---------------- */

const searchQuery = z.object({
  q: z.string().trim().max(300).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  level: z.enum(['junior', 'mid-level', 'senior']).optional(),
  skill: z.string().max(100).optional(),
  budget: z.coerce.number().int().min(0).optional(),          // max monthly rate, in rupees
  available: z.coerce.number().int().min(0).max(365).optional(), // can start within N days
  engagement: z.enum(['full-time', 'part-time']).optional(),
  verified: z.enum(['1']).optional(),                         // Verified badge only
});

function shapeResults(viewer: 'visitor' | 'client' | 'admin' | 'company', results: { d: any; match: number }[]) {
  const all = results.map((r) => serializeDeveloper(viewer === 'company' ? 'visitor' : viewer, r.d, null, { isOwner: false, matchPercent: r.match }));
  return { bestFit: all.slice(0, 2), top5: all.slice(2, 5), rest: all.slice(5), all };
}

publicRouter.get('/search', async (req, res) => {
  const p = searchQuery.parse(req.query);
  const parsed = await parseQuery(p.q ?? '');
  const { results, total } = await searchDevelopers(parsed, { limit: p.limit ?? 20, level: p.level, skillSlug: p.skill, maxMonthlyPaise: p.budget ? p.budget * 100 : undefined, availableWithinDays: p.available, engagement: p.engagement, verifiedOnly: p.verified === '1' });
  const filterSkill = p.skill ? (await allSkills()).find((s) => s.slug === p.skill) : null;
  await logSearch('text', p.q ?? (filterSkill?.name ?? null), total, { skillIds: [...parsed.skills.map((s) => s.id), ...(filterSkill ? [filterSkill.id] : [])], clientUserId: req.user?.role === 'client' ? req.user.id : null });
  res.json({ parsed, total, ...shapeResults(req.user?.role ?? 'visitor', results) });
});

publicRouter.post('/search/jd', upload.single('file'), async (req, res) => {
  let text = typeof req.body?.text === 'string' ? req.body.text : '';
  let filename: string | null = null;
  if (req.file) {
    filename = req.file.originalname;
    text = await jdFileToText(req.file.buffer, req.file.originalname);
  }
  text = text.trim();
  if (text.length < 20) throw badRequest('Paste a job description with at least a few lines, or upload a file.');
  const limit = Math.min(Number(req.body?.limit ?? 20) || 20, 50);
  const parsed = await parseQuery(text);
  const { results, total } = await searchDevelopers(parsed, { limit });
  await logSearch('jd', parsed.role ?? filename, total, { skillIds: parsed.skills.map((s) => s.id), clientUserId: req.user?.role === 'client' ? req.user.id : null });
  if (req.user?.role === 'client') {
    await q(
      `INSERT INTO saved_searches(client_user_id, kind, jd_text, jd_filename, parsed) VALUES ($1,'jd',$2,$3,$4)`,
      [req.user.id, text.slice(0, 20000), filename, JSON.stringify({ skills: parsed.skills, role: parsed.role, minYears: parsed.minYears, maxYears: parsed.maxYears })],
    );
  }
  res.json({ parsed, total, ...shapeResults(req.user?.role ?? 'visitor', results) });
});

/* ---------------- Companies ---------------- */

const companyQuery = z.object({
  q: z.string().trim().max(200).optional(),
  tech: z.string().trim().max(100).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  sort: z.enum(['best', 'rating', 'reviews', 'name']).catch('best').optional(),
  page: z.coerce.number().int().min(1).optional(),
});

/** Company card for the directory. Bench size is deliberately not part of it. */
function directoryCompany(c: any, reviews: ReturnType<typeof buildBreakdown>) {
  return {
    id: c.id, name: c.name, slug: c.slug, verified: c.verified, technologies: c.technologies ?? [], location: c.location ?? null,
    hasLogo: !!c.logo_key, featured: !!(c.featured_until && new Date(c.featured_until).getTime() > Date.now()),
    about: typeof c.about === 'string' && c.about ? (c.about.length > 160 ? `${c.about.slice(0, c.about.lastIndexOf(' ', 160))}…` : c.about) : null,
    teamSize: c.team_size ?? null, yearsInBusiness: c.years_in_business ?? null, services: c.services ?? [],
    reviews,
  };
}

/** Type-ahead for company search: from 3 letters, the best matching approved companies with their rating. */
/**
 * A client's shortlist shared by link. Shows the same limited fields a visitor sees in search:
 * no client name or company, no developer company, no contact details.
 */
publicRouter.get('/shared-shortlist/:token', async (req, res) => {
  const token = String(req.params.token);
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) throw notFound('This link does not work any more.');
  const share = await one('SELECT client_user_id FROM shortlist_shares WHERE token=$1', [token]);
  if (!share) throw notFound('This link does not work any more.');
  const rows = await q(
    `SELECT d.* FROM shortlists s JOIN developers d ON d.id=s.developer_id JOIN companies c ON c.id=d.company_id
      WHERE s.client_user_id=$1 AND ${VISIBLE_DEV_SQL} ORDER BY s.created_at DESC LIMIT 50`,
    [share.client_user_id],
  );
  res.set('x-robots-tag', 'noindex, nofollow');
  res.json({ developers: rows.map((d) => serializeDeveloper('visitor', d, null, { isOwner: false })) });
});

publicRouter.get('/companies/suggest', async (req, res) => {
  const term = String(req.query.q ?? '').trim().slice(0, 80);
  if (term.length < 3) return res.json({ companies: [] });
  const like = `%${term.replace(/[\\%_]/g, (m) => '\\' + m)}%`;
  const rows = await q(
    `SELECT c.name, c.slug, c.location, c.logo_key, c.verified, c.total_rating, c.total_review_count
       FROM companies c
      WHERE c.status='approved' AND (c.name ILIKE $1 OR EXISTS (SELECT 1 FROM unnest(c.technologies || c.services) t WHERE t ILIKE $1))
      ORDER BY (c.name ILIKE $2) DESC, (c.name ILIKE $1) DESC, c.total_review_count DESC, c.name
      LIMIT 6`,
    [like, `${like.slice(1)}`],
  );
  res.setHeader('cache-control', 'public, max-age=60');
  res.json({
    companies: rows.map((c) => ({
      name: c.name, slug: c.slug, location: c.location, verified: c.verified, hasLogo: !!c.logo_key,
      rating: Number(c.total_rating ?? 0), reviews: Number(c.total_review_count ?? 0),
    })),
  });
});

publicRouter.get('/companies', async (req, res) => {
  const p = companyQuery.parse(req.query);
  const where = [`c.status='approved'`];
  const params: unknown[] = [];
  if (p.q) { params.push(`%${p.q}%`); where.push(`(c.name ILIKE $${params.length} OR EXISTS (SELECT 1 FROM unnest(c.technologies || c.services) t WHERE t ILIKE $${params.length}))`); }
  if (p.tech) { params.push(p.tech); where.push(`EXISTS (SELECT 1 FROM unnest(c.technologies) t WHERE lower(t)=lower($${params.length}))`); }
  if (p.minRating) { params.push(p.minRating); where.push(`c.total_rating >= $${params.length}`); }
  const order = { best: '(c.featured_until IS NOT NULL AND c.featured_until > now()) DESC, c.strength DESC, c.total_review_count DESC, c.name', rating: 'c.total_rating DESC, c.total_review_count DESC, c.name', reviews: 'c.total_review_count DESC, c.total_rating DESC, c.name', name: 'c.name' }[p.sort ?? 'best'];
  const pageSize = 20;
  const page = p.page ?? 1;
  const rows = await q(
    `SELECT c.id, c.name, c.slug, c.verified, c.technologies, c.services, c.location, c.logo_key, c.featured_until, c.about, c.team_size, c.years_in_business,
            c.rating_avg, c.review_count, c.total_review_count, c.total_rating,
            COUNT(*) OVER() AS total
       FROM companies c
      WHERE ${where.join(' AND ')}
      ORDER BY ${order}
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    params,
  );
  const techs = await q<{ t: string; n: string }>(`SELECT t, COUNT(*) n FROM companies c, unnest(c.technologies) t WHERE c.status='approved' GROUP BY t ORDER BY n DESC, t LIMIT 30`);
  const breakdowns = await reviewSummaries(rows as any);
  res.json({ total: Number(rows[0]?.total ?? 0), page, pageSize, companies: rows.map((c) => directoryCompany(c, breakdowns.get(c.id)!)), technologies: techs.map((x) => x.t) });
});

publicRouter.get('/companies/:slug', async (req, res) => {
  const c = await one(`SELECT c.* FROM companies c WHERE c.slug=$1 AND c.status='approved'`, [req.params.slug]);
  if (!c) throw notFound('Company not found.');
  const reviewBreakdown = await reviewSummary(c);
  // The overview and the review counts are public; client review texts and developer profiles need a login.
  const company = {
    id: c.id, name: c.name, slug: c.slug, verified: c.verified, technologies: c.technologies ?? [], services: c.services ?? [], industries: c.industries ?? [],
    hasLogo: !!c.logo_key, about: c.about, website: c.website, location: c.location, teamSize: c.team_size, yearsInBusiness: c.years_in_business, foundedYear: c.founded_year ?? null,
    createdAt: c.created_at, featured: !!(c.featured_until && new Date(c.featured_until).getTime() > Date.now()),
    ratingAvg: Number(c.rating_avg), reviewCount: Number(c.review_count),
    // Only what was checked, never the numbers themselves.
    trust: c.verified ? { gstChecked: !!c.gst_number, cinChecked: !!c.cin_number, documentChecked: !!c.verification_doc_key, verifiedAt: c.verified_at ?? null } : null,
  };
  if (!req.user) return res.json({ company, reviewBreakdown, requiresLogin: true });
  const [reviews, devs] = await Promise.all([
    q(`SELECT r.id, r.rating, r.title, r.body, r.created_at, u.name AS client_name FROM reviews r JOIN users u ON u.id=r.client_user_id WHERE r.company_id=$1 AND r.status='approved' ORDER BY r.created_at DESC LIMIT 50`, [c.id]),
    q(`SELECT d.* FROM developers d WHERE d.company_id=$1 AND d.status='listed' ORDER BY d.profile_complete DESC, d.updated_at DESC LIMIT 12`, [c.id]),
  ]);
  res.json({
    company: { ...company, contactPerson: c.contact_person },
    reviewBreakdown,
    reviews: reviews.map((r) => ({ id: r.id, rating: r.rating, title: r.title, body: r.body, createdAt: r.created_at, clientName: firstNameInitial(r.client_name) })),
    developers: devs.map((d) => serializeDeveloper(req.user!.role, d, c, { isOwner: false })),
  });
});

/** Sends a stored logo. With ?v=mono, the flat background is removed for the one-tone homepage strip. */
async function sendLogo(req: any, res: any, key: string) {
  const { getFile, MIME } = await import('../lib/storage');
  const f = await getFile(key);
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('cache-control', 'public, max-age=3600');
  if (req.query.v === 'mono') {
    try {
      res.setHeader('content-type', 'image/png');
      return res.send(await monoLogo(key, f.body));
    } catch { /* fall through to the original */ }
  }
  res.setHeader('content-type', MIME[key.slice(key.lastIndexOf('.'))] ?? 'application/octet-stream');
  res.send(f.body);
}

publicRouter.get('/homepage-logos/:id', async (req, res) => {
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) throw notFound();
  const r = await one('SELECT logo_key FROM homepage_logos WHERE id=$1 AND visible', [req.params.id]);
  if (!r) throw notFound();
  await sendLogo(req, res, r.logo_key);
});

publicRouter.get('/companies/:slug/logo', async (req, res) => {
  const c = await one('SELECT logo_key FROM companies WHERE slug=$1', [req.params.slug]);
  if (!c?.logo_key) throw notFound();
  await sendLogo(req, res, c.logo_key);
});

/* ---------------- Contact ---------------- */

publicRouter.post('/contact', async (req, res) => {
  const b = z
    .object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().max(200),
      company: z.string().trim().min(2).max(150),
      role: z.enum(['client', 'company', 'other']),
      topic: z.enum(['hire', 'list', 'account', 'partnership', 'other']),
      message: z.string().trim().min(10).max(3000),
      website: z.string().optional(), // hidden field; people never fill it
      visitId: z.string().max(40).optional().nullable(),
    })
    .parse(req.body);
  // Bots fill every field. Pretend it worked so they do not retry.
  if (b.website) return res.status(201).json({ ok: true });
  const check = checkWorkEmail(b.email);
  if (!check.ok) throw badRequest(check.message, 'email');
  const subject = CONTACT_TOPICS[b.topic];
  await q('INSERT INTO contact_messages(name, email, company, role, topic, subject, message, visit_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [b.name, b.email.toLowerCase(), b.company, b.role, b.topic, subject, b.message, await validVisitId(b.visitId)]);
  res.status(201).json({ ok: true });
});

/* ---------------- Post a requirement without an account ---------------- */

publicRouter.post('/requirement-leads', async (req, res) => {
  const b = z
    .object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().max(200),
      companyName: z.string().trim().min(2).max(150),
      skills: z.array(z.string().trim().min(1).max(60)).min(1).max(10),
      minYears: z.coerce.number().int().min(0).max(30).default(0),
      budget: z.coerce.number().int().min(0).max(100000000).optional().nullable(),
      budgetUnit: z.enum(['month', 'hour']).default('month'),
      engagement: z.enum(['full-time', 'part-time', 'both']).default('full-time'),
      city: z.string().trim().max(80).optional().nullable(),
      notes: z.string().trim().max(1000).optional().nullable(),
      website: z.string().optional(), // hidden field; people never fill it
    })
    .parse(req.body);
  if (b.website) return res.status(201).json({ token: null, total: 0, developers: [] });
  const check = checkWorkEmail(b.email);
  if (!check.ok) throw badRequest(check.message, 'email');
  const { lead, total, results } = await createLead({
    name: b.name, email: b.email, companyName: b.companyName, skills: b.skills, minYears: b.minYears,
    budgetPaise: b.budget ? b.budget * 100 : null, budgetUnit: b.budgetUnit, engagement: b.engagement,
    city: b.city || null, notes: b.notes ? maskContactDetails(b.notes) : null,
  });
  res.status(201).json({ token: lead.token, lead: shapeLeadPublic(lead), total, developers: shapeMatches(results) });
});

/** Private matches page for a lead (the link is in the email). */
publicRouter.get('/requirement-leads/:token', async (req, res) => {
  const lead = await leadByToken(String(req.params.token));
  if (!lead) throw notFound('This link is not valid any more.');
  const { total, results } = await matchesFor(lead, { limit: 20 });
  res.json({ lead: shapeLeadPublic(lead), total, developers: shapeMatches(results) });
});

publicRouter.post('/alerts/set', async (req, res) => {
  const b = z.object({ kind: z.enum(['lead', 'req']), id: z.string().uuid(), sig: z.string().max(64), on: z.boolean() }).parse(req.body);
  if (!(await setAlerts(b.kind, b.id, b.sig, b.on))) throw notFound('This link is not valid any more.');
  res.json({ ok: true, on: b.on });
});

/** Called once per browser session by the website, on the first page opened. Returns the visit id. */
publicRouter.post('/visit', async (req, res) => {
  const b = z.object({
    referrer: z.string().max(500).optional().nullable(),
    path: z.string().max(500).optional().nullable(),
    utmSource: z.string().max(80).optional().nullable(),
    utmCampaign: z.string().max(120).optional().nullable(),
    utmMedium: z.string().max(80).optional().nullable(),
    returning: z.boolean().optional(),
  }).parse(req.body ?? {});
  const visitId = await recordVisit(req, b).catch(() => null);
  res.status(201).json({ visitId });
});

/* ---------------- Free resources (email to download) ---------------- */

// apps/api/assets/resources, from both src/routes (dev) and dist/routes (build).
const RESOURCE_DIR = path.join(__dirname, '..', '..', 'assets', 'resources');

function resourceSig(leadId: string, slug: string) {
  return crypto.createHmac('sha256', config.jwtSecret).update(`resource:${slug}:${leadId}`).digest('hex').slice(0, 32);
}

publicRouter.post('/resources/:slug/lead', async (req, res) => {
  const r = findResource(req.params.slug);
  if (!r) throw notFound();
  const b = z
    .object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().max(200),
      company: z.string().trim().min(2).max(150),
      role: z.enum(['client', 'company', 'other']),
      sourcePath: z.string().max(300).optional(),
      website: z.string().optional(), // hidden field; people never fill it
    })
    .parse(req.body);
  if (b.website) return res.status(201).json({ ok: true, downloadUrl: `/resources/${r.slug}` });
  const check = checkWorkEmail(b.email);
  if (!check.ok) throw badRequest(check.message, 'email');
  const lead = await one<{ id: string }>(
    `INSERT INTO resource_leads(resource_slug, name, email, company, role, source_path) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (resource_slug, email) DO UPDATE SET name=EXCLUDED.name, company=EXCLUDED.company, role=EXCLUDED.role, last_seen_at=now()
     RETURNING id`,
    [r.slug, b.name, b.email.toLowerCase(), b.company, b.role, b.sourcePath ?? null],
  );
  res.status(201).json({ ok: true, downloadUrl: `/api/public/resources/${r.slug}/file?lead=${lead!.id}&sig=${resourceSig(lead!.id, r.slug)}` });
});

publicRouter.get('/resources/:slug/file', async (req, res) => {
  const r = findResource(req.params.slug);
  const lead = String(req.query.lead ?? '');
  const sig = String(req.query.sig ?? '');
  if (!r || !/^[0-9a-f-]{36}$/i.test(lead) || sig.length !== 32) throw notFound();
  const want = resourceSig(lead, r.slug);
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) throw notFound();
  const row = await one('UPDATE resource_leads SET downloads = downloads + 1, last_seen_at = now() WHERE id=$1 AND resource_slug=$2 RETURNING id', [lead, r.slug]);
  if (!row) throw notFound();
  const file = path.join(RESOURCE_DIR, r.file);
  if (!fs.existsSync(file)) throw notFound();
  res.setHeader('content-type', 'application/pdf');
  res.setHeader('content-disposition', `attachment; filename="${r.downloadName}"`);
  res.setHeader('cache-control', 'private, no-store');
  res.setHeader('x-robots-tag', 'noindex');
  fs.createReadStream(file).pipe(res);
});

const CONTACT_TOPICS = { hire: 'Hiring a developer', list: 'Listing our bench', account: 'Account or billing help', partnership: 'Partnership', other: 'Something else' } as const;

/* ---------------- SEO helpers for the web app ---------------- */

publicRouter.get('/seo/pages', async (_req, res) => {
  res.json(await q('SELECT path, title, description, noindex, in_sitemap FROM seo_pages'));
});

publicRouter.get('/seo/redirects', async (_req, res) => {
  res.json(await q('SELECT from_path, to_path, status_code FROM redirects'));
});

publicRouter.get('/seo/sitemap', async (_req, res) => {
  const [skills, companies, pages] = await Promise.all([
    indexablePlaces(),
    q(`SELECT slug, created_at FROM companies WHERE status='approved'`),
    q(`SELECT path FROM seo_pages WHERE in_sitemap = false OR noindex = true`),
  ]);
  res.json({ skills: skills.skills, places: skills.places, skillCities: skills.skillCities, skillStates: skills.skillStates, levelCities: skills.levelCities, companies: companies.map((c) => c.slug), excluded: pages.map((p) => p.path) });
});
