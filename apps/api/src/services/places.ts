import { CITIES, STATES, cityBySlug, cityOfLocation, citiesInState, stateBySlug, stateOfLocation, type City, type State } from '@benchhire/shared';
import { q } from '../lib/db';
import { VISIBLE_DEV_SQL } from './developers';
import { allSkills } from './skills';

/**
 * Counts behind the city, state and skill-in-city pages. A developer belongs to the city of the
 * company that employs them. Only approved companies and listed developers count (the same
 * rule as public search), and nothing here names a developer's employer.
 */

interface Co {
  id: string; name: string; slug: string; verified: boolean; logo_key: string | null; location: string | null;
  total_rating: string | null; total_review_count: number | null; city: City | null; state: State | null;
}
interface Dev { id: string; company_id: string; skill_ids: number[]; exp_months: number; rate_monthly_paise: number | null }
interface Index { companies: Co[]; devs: Dev[]; byCompany: Map<string, Co> }

let cache: { at: number; data: Index } | null = null;
const TTL_MS = 10_000;

async function index(): Promise<Index> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.data;
  const [companies, devs] = await Promise.all([
    q(`SELECT id, name, slug, verified, logo_key, location, total_rating, total_review_count FROM companies WHERE status='approved' ORDER BY total_review_count DESC NULLS LAST, name`),
    q<Dev>(`SELECT d.id, d.company_id, d.skill_ids, d.exp_months, d.rate_monthly_paise FROM developers d JOIN companies c ON c.id=d.company_id WHERE ${VISIBLE_DEV_SQL}`),
  ]);
  const cos: Co[] = companies.map((c: any) => ({ ...c, city: cityOfLocation(c.location), state: stateOfLocation(c.location) }));
  const data = { companies: cos, devs, byCompany: new Map(cos.map((c) => [c.id, c])) };
  cache = { at: Date.now(), data };
  return data;
}

/** Drops the cached counts (tests, admin changes that should show at once). */
export function clearPlaceCache() { cache = null; }

export type Place = { kind: 'city'; city: City } | { kind: 'state'; state: State };

export function findPlace(slug: string): Place | null {
  const city = cityBySlug(slug);
  if (city) return { kind: 'city', city };
  const state = stateBySlug(slug);
  return state ? { kind: 'state', state } : null;
}

const inPlace = (p: Place) => (c: Co) => (p.kind === 'city' ? c.city?.slug === p.city.slug : c.state?.slug === p.state.slug);

export function publicPlaceCompany(c: Co) {
  return { name: c.name, slug: c.slug, verified: c.verified, hasLogo: !!c.logo_key, location: c.location, rating: Number(c.total_rating ?? 0), reviews: Number(c.total_review_count ?? 0) };
}

function levelMix(devs: Dev[]) {
  return {
    junior: devs.filter((d) => d.exp_months < 24).length,
    mid: devs.filter((d) => d.exp_months >= 24 && d.exp_months < 60).length,
    senior: devs.filter((d) => d.exp_months >= 60).length,
  };
}

function medianYears(devs: Dev[]) {
  if (!devs.length) return null;
  const m = devs.map((d) => d.exp_months).sort((a, b) => a - b)[Math.floor(devs.length / 2)];
  return Math.round(m / 6) / 2;
}

async function skillCounts(devs: Dev[]) {
  const skills = await allSkills();
  const counts = new Map<number, number>();
  for (const d of devs) for (const id of d.skill_ids ?? []) counts.set(id, (counts.get(id) ?? 0) + 1);
  return skills
    .filter((s) => counts.has(s.id))
    .map((s) => ({ name: s.name, slug: s.slug, count: counts.get(s.id)! }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Everything a city or state page shows, apart from the developer cards. */
export async function placeSummary(p: Place) {
  const ix = await index();
  const cos = ix.companies.filter(inPlace(p));
  const ids = new Set(cos.map((c) => c.id));
  const devs = ix.devs.filter((d) => ids.has(d.company_id));
  const cityCounts = (cities: City[]) =>
    cities.map((c) => {
      const cc = ix.companies.filter((x) => x.city?.slug === c.slug);
      const cids = new Set(cc.map((x) => x.id));
      return { slug: c.slug, name: c.name, companies: cc.length, developers: ix.devs.filter((d) => cids.has(d.company_id)).length };
    });
  const sameState = p.kind === 'city' ? (p.city.state ? citiesInState(p.city.state).filter((c) => c.slug !== p.city.slug) : []) : citiesInState(p.state.slug);
  return {
    companyIds: [...ids],
    companies: cos.slice(0, 12).map(publicPlaceCompany),
    companyCount: cos.length,
    developerCount: devs.length,
    medianYears: medianYears(devs),
    levels: levelMix(devs),
    skills: await skillCounts(devs),
    cities: cityCounts(sameState),
  };
}

const placeKey = (c: Co) => c.city?.slug ?? (c.state ? `state:${c.state.slug}` : null);

/** Counts for one skill in one city or state. */
export async function skillPlaceSummary(skillId: number, p: Place) {
  const ix = await index();
  const cos = ix.companies.filter(inPlace(p));
  const ids = new Set(cos.map((c) => c.id));
  const placeDevs = ix.devs.filter((d) => ids.has(d.company_id));
  const devs = placeDevs.filter((d) => d.skill_ids?.includes(skillId));
  const withSkill = new Set(devs.map((d) => d.company_id));
  // Same skill in other cities (city page) or other states (state page), for links.
  const elsewhere = new Map<string, number>();
  for (const d of ix.devs) {
    const co = ix.byCompany.get(d.company_id);
    const key = p.kind === 'city' ? co?.city?.slug : co?.state?.slug;
    const own = p.kind === 'city' ? p.city.slug : p.state.slug;
    if (key && key !== own && d.skill_ids?.includes(skillId)) elsewhere.set(key, (elsewhere.get(key) ?? 0) + 1);
  }
  const nameOf = (slug: string) => (p.kind === 'city' ? cityBySlug(slug)!.name : stateBySlug(slug)!.name);
  // On a state page: how the skill's developers spread over the state's cities.
  const byCity = new Map<string, number>();
  for (const d of devs) { const c = ix.byCompany.get(d.company_id)?.city; if (c) byCity.set(c.slug, (byCity.get(c.slug) ?? 0) + 1); }
  const spread = new Set(devs.map((d) => placeKey(ix.byCompany.get(d.company_id)!))).size;
  return {
    companyIds: [...withSkill],
    companies: cos.filter((c) => withSkill.has(c.id)).slice(0, 8).map(publicPlaceCompany),
    companyCount: withSkill.size,
    placeCompanyCount: cos.length,
    developerCount: devs.length,
    medianYears: medianYears(devs),
    levels: levelMix(devs),
    spread,
    cities: [...byCity.entries()].map(([slug, count]) => ({ slug, name: cityBySlug(slug)!.name, count })).sort((a, b) => b.count - a.count),
    otherSkills: (await skillCounts(placeDevs)).filter((s) => s.count > 0),
    otherPlaces: [...elsewhere.entries()].map(([slug, count]) => ({ slug, name: nameOf(slug), count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}

export const LEVELS = {
  junior: { label: 'Junior', min: 0, max: 24, years: '0 to 2 years' },
  'mid-level': { label: 'Mid-level', min: 24, max: 60, years: '2 to 5 years' },
  senior: { label: 'Senior', min: 60, max: 1200, years: '5+ years' },
} as const;
export type LevelSlug = keyof typeof LEVELS;
const atLevel = (l: LevelSlug) => (d: Dev) => d.exp_months >= LEVELS[l].min && d.exp_months < LEVELS[l].max;

/** Counts for one experience level in one city. */
export async function levelCitySummary(level: LevelSlug, city: City) {
  const ix = await index();
  const cos = ix.companies.filter((c) => c.city?.slug === city.slug);
  const ids = new Set(cos.map((c) => c.id));
  const cityDevs = ix.devs.filter((d) => ids.has(d.company_id));
  const devs = cityDevs.filter(atLevel(level));
  const withLevel = new Set(devs.map((d) => d.company_id));
  const elsewhere = new Map<string, number>();
  for (const d of ix.devs.filter(atLevel(level))) {
    const c = ix.byCompany.get(d.company_id)?.city;
    if (c && c.slug !== city.slug) elsewhere.set(c.slug, (elsewhere.get(c.slug) ?? 0) + 1);
  }
  return {
    companyIds: [...withLevel],
    companies: cos.filter((c) => withLevel.has(c.id)).slice(0, 8).map(publicPlaceCompany),
    companyCount: withLevel.size,
    developerCount: devs.length,
    cityDeveloperCount: cityDevs.length,
    medianYears: medianYears(devs),
    levels: levelMix(cityDevs),
    skills: await skillCounts(devs),
    otherCities: [...elsewhere.entries()].map(([slug, count]) => ({ slug, name: cityBySlug(slug)!.name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}

/** Cities with listed developers at a level, for the level page. */
export async function citiesForLevel(level: LevelSlug) {
  const ix = await index();
  const counts = new Map<string, number>();
  for (const d of ix.devs.filter(atLevel(level))) {
    const c = ix.byCompany.get(d.company_id)?.city;
    if (c) counts.set(c.slug, (counts.get(c.slug) ?? 0) + 1);
  }
  return [...counts.entries()].map(([slug, count]) => ({ slug, name: cityBySlug(slug)!.name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Cities where a skill has listed developers, for the skill page. */
export async function citiesForSkill(skillId: number) {
  const ix = await index();
  const counts = new Map<string, number>();
  for (const d of ix.devs) {
    const c = ix.byCompany.get(d.company_id)?.city;
    if (c && d.skill_ids?.includes(skillId)) counts.set(c.slug, (counts.get(c.slug) ?? 0) + 1);
  }
  return [...counts.entries()].map(([slug, count]) => ({ slug, name: cityBySlug(slug)!.name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Every city and state with its counts, for the locations page and the footer. */
export async function placeDirectory() {
  const ix = await index();
  const devsByCompany = new Map<string, number>();
  for (const d of ix.devs) devsByCompany.set(d.company_id, (devsByCompany.get(d.company_id) ?? 0) + 1);
  const count = (cos: Co[]) => ({ companies: cos.length, developers: cos.reduce((n, c) => n + (devsByCompany.get(c.id) ?? 0), 0) });
  return {
    states: STATES.map((s) => ({ slug: s.slug, name: s.name, ...count(ix.companies.filter((c) => c.state?.slug === s.slug)) })),
    cities: CITIES.map((c) => ({ slug: c.slug, name: c.name, state: c.state, ...count(ix.companies.filter((x) => x.city?.slug === c.slug)) })),
  };
}

/** A skill-in-city page is indexed with one developer for skills with full copy, three for the rest. */
export const skillCityIndexable = (hasLanding: boolean, developers: number) => developers >= (hasLanding ? 1 : 3);
/** A skill-in-state page must add something over the city page: developers from at least two places in the state. */
export const skillStateIndexable = (hasLanding: boolean, developers: number, spread: number) => spread >= 2 && skillCityIndexable(hasLanding, developers);

/**
 * Pages worth indexing: a city or state needs at least one approved company, a skill-in-city
 * page needs at least one listed developer, and a skill page without written copy needs one too.
 * Everything else still opens (noindex) so links never break, but stays out of the sitemap.
 */
export async function indexablePlaces() {
  const ix = await index();
  const dir = await placeDirectory();
  const skills = await allSkills();
  const pairs = new Map<string, number>();
  const statePairs = new Map<string, { n: number; spots: Set<string> }>();
  const levelPairs = new Set<string>();
  const skillHasDevs = new Set<number>();
  for (const d of ix.devs) {
    const co = ix.byCompany.get(d.company_id)!;
    const c = co.city;
    if (c) for (const l of Object.keys(LEVELS) as LevelSlug[]) if (atLevel(l)(d)) levelPairs.add(`${l}/${c.slug}`);
    for (const id of d.skill_ids ?? []) {
      skillHasDevs.add(id);
      if (c) pairs.set(`${id}|${c.slug}`, (pairs.get(`${id}|${c.slug}`) ?? 0) + 1);
      if (co.state) {
        const k = `${id}|${co.state.slug}`;
        const e = statePairs.get(k) ?? { n: 0, spots: new Set<string>() };
        e.n++; e.spots.add(placeKey(co)!);
        statePairs.set(k, e);
      }
    }
  }
  const byId = new Map(skills.map((s) => [s.id, s]));
  return {
    places: [...dir.cities, ...dir.states].filter((p) => p.companies > 0).map((p) => p.slug),
    skillCities: [...pairs.entries()].flatMap(([k, n]) => {
      const [id, city] = k.split('|');
      const s = byId.get(Number(id));
      return s && skillCityIndexable(s.has_landing, n) ? [`${s.slug}/${city}`] : [];
    }),
    skillStates: [...statePairs.entries()].flatMap(([k, e]) => {
      const [id, state] = k.split('|');
      const s = byId.get(Number(id));
      return s && skillStateIndexable(s.has_landing, e.n, e.spots.size) ? [`${s.slug}/${state}`] : [];
    }),
    levelCities: [...levelPairs],
    skills: skills.filter((s) => s.has_landing || skillHasDevs.has(s.id)).map((s) => s.slug),
  };
}
