import { linkMatchesPlatform } from '@benchhire/shared';
import { one, q } from '../lib/db';
import { recomputeReviewTotals } from './review-sources';

/**
 * Reads review counts automatically, with plain code:
 * - Google: the official Places API (GOOGLE_PLACES_API_KEY), searched by company name and city.
 * - Trustpilot: the official Business Units API when TRUSTPILOT_API_KEY is set.
 * - Every other platform, and Trustpilot without a key: the public profile page the company linked,
 *   read for the schema.org rating data (JSON-LD or microdata) that the page itself publishes.
 * A new link counts only after an admin approves it; after that the number updates by itself.
 * When nothing can be read, the old number stays and the admin sees the reason.
 */

export interface Found { count: number; rating: number; method: string }

const UA = 'BenchHireReviewCheck/1.0 (+review count check; one request per profile per day)';
const MAX_BYTES = 3 * 1024 * 1024;

/* ---------- Reading rating data out of a page ---------- */

function num(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(String(v).replace(/[,\s]/g, ''));
  return Number.isFinite(n) ? n : null;
}

function fromAggregate(a: any): { count: number; rating: number } | null {
  if (!a || typeof a !== 'object') return null;
  const count = num(a.reviewCount) ?? num(a.ratingCount);
  let rating = num(a.ratingValue);
  const best = num(a.bestRating) ?? 5;
  if (count === null || rating === null || count < 0) return null;
  if (best && best !== 5 && best > 0) rating = (rating / best) * 5;
  if (rating < 0 || rating > 5) return null;
  return { count: Math.round(count), rating: Math.round(rating * 10) / 10 };
}

type Agg = { count: number; rating: number; depth: number };

function walk(node: any, out: Agg[], depth = 0) {
  if (!node || typeof node !== 'object') return;
  // Arrays and @graph lists hold top-level entities: they do not add depth.
  if (Array.isArray(node)) { node.forEach((n) => walk(n, out, depth)); return; }
  const type = ([] as string[]).concat(node['@type'] ?? []).map(String);
  if (type.includes('AggregateRating')) { const r = fromAggregate(node); if (r) out.push({ ...r, depth }); }
  if (node.aggregateRating) { const r = fromAggregate(node.aggregateRating); if (r) out.push({ ...r, depth }); }
  for (const [k, v] of Object.entries(node)) if (k !== 'aggregateRating' && typeof v === 'object') walk(v, out, k === '@graph' ? depth : depth + 1);
}

const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

/** Finds the review count and rating a page publishes for itself. Exported for tests. */
export function parseRatingFromHtml(html: string): { count: number; rating: number } | null {
  const found: Agg[] = [];
  // 1. JSON-LD blocks.
  const ld = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (let m; (m = ld.exec(html)); ) {
    try { walk(JSON.parse(m[1].trim()), found); } catch { try { walk(JSON.parse(decode(m[1].trim())), found); } catch { /* not JSON */ } }
  }
  // 2. Microdata: itemprop="ratingValue" / "reviewCount" (content attribute or element text).
  if (!found.length) {
    const prop = (name: string) => {
      const re = new RegExp(`itemprop=["']${name}["'][^>]*?(?:content=["']([^"']+)["'][^>]*>|>([^<]{1,40})<)`, 'i');
      const re2 = new RegExp(`content=["']([^"']+)["'][^>]*itemprop=["']${name}["']`, 'i');
      const m = html.match(re) ?? html.match(re2);
      return m ? (m[1] ?? m[2] ?? null) : null;
    };
    const r = fromAggregate({ ratingValue: prop('ratingValue'), reviewCount: prop('reviewCount') ?? prop('ratingCount'), bestRating: prop('bestRating') });
    if (r) found.push({ ...r, depth: 0 });
  }
  if (!found.length) return null;
  // The page's main entity wins: the least nested rating, and the first one on the page when tied.
  // Ratings nested inside other items (related companies, listed services) are ignored.
  const top = found.reduce((best, f) => (f.depth < best.depth ? f : best));
  return { count: top.count, rating: top.rating };
}

/* ---------- Network ---------- */

/** Fetches a profile page, following redirects only within the same platform's domains. */
async function fetchPage(platform: string, url: string): Promise<string> {
  let current = url;
  for (let hop = 0; hop < 4; hop++) {
    if (!/^https:\/\//i.test(current) || !linkMatchesPlatform(platform, current)) throw new Error('Link is not an https page on the platform');
    const res = await fetch(current, {
      redirect: 'manual',
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml', 'accept-language': 'en' },
      signal: AbortSignal.timeout(15000),
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) { current = new URL(res.headers.get('location')!, current).toString(); continue; }
    if (res.status === 403 || res.status === 429 || res.status === 503) throw new Error(`The site blocked the automatic check (HTTP ${res.status})`);
    if (!res.ok) throw new Error(`The page answered HTTP ${res.status}`);
    const reader = res.body?.getReader();
    if (!reader) return '';
    const chunks: Uint8Array[] = []; let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length; chunks.push(value);
      if (size > MAX_BYTES) { await reader.cancel(); break; }
    }
    return Buffer.concat(chunks).toString('utf8');
  }
  throw new Error('Too many redirects');
}

const hostOf = (u: string | null | undefined) => { try { return new URL(/^https?:/i.test(u ?? '') ? u! : `https://${u}`).hostname.replace(/^www\./, '').toLowerCase(); } catch { return null; } };

export interface PlaceCandidate { id: string; name: string; address: string | null; website: string | null; count: number; rating: number; websiteMatches: boolean }

/** One Places API call, retried once after a short pause when Google is busy or briefly refuses. */
async function placesCall(url: string, init: RequestInit): Promise<any> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new Error('Google needs GOOGLE_PLACES_API_KEY in the server settings');
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), 'x-goog-api-key': key }, signal: AbortSignal.timeout(15000) });
    if (res.ok) return res.json();
    if (attempt === 0 && [403, 429, 500, 502, 503].includes(res.status)) { await new Promise((r) => setTimeout(r, 5000)); continue; }
    const err: any = await res.json().catch(() => null);
    const why = [err?.error?.status, err?.error?.message].filter(Boolean).join(': ').slice(0, 200);
    throw new Error(`Google Places answered HTTP ${res.status}${why ? ` (${why})` : ''}`);
  }
}

const SEARCH_FIELDS = 'places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.websiteUri';

/**
 * Google listings that could be this company: searched by name with city and by name alone.
 * A listing counts as a match only when its website is the company's own domain.
 */
export async function googleCandidates(company: CompanyRef): Promise<PlaceCandidate[]> {
  const site = hostOf(company.website);
  const queries = [...new Set([[company.name, company.location].filter(Boolean).join(', '), company.name])];
  const seen = new Map<string, PlaceCandidate>();
  for (const textQuery of queries) {
    const d = await placesCall('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-fieldmask': SEARCH_FIELDS }, body: JSON.stringify({ textQuery, pageSize: 10 }),
    });
    for (const x of d.places ?? []) {
      if (seen.has(x.id)) continue;
      const h = hostOf(x.websiteUri);
      seen.set(x.id, {
        id: x.id, name: x.displayName?.text ?? '', address: x.formattedAddress ?? null, website: x.websiteUri ?? null,
        count: Number(x.userRatingCount ?? 0), rating: Math.round(Number(x.rating ?? 0) * 10) / 10,
        websiteMatches: !!(site && h && (h === site || h.endsWith(`.${site}`) || site.endsWith(`.${h}`))),
      });
    }
  }
  return [...seen.values()].sort((a, b) => Number(b.websiteMatches) - Number(a.websiteMatches) || b.count - a.count);
}

async function viaGooglePlaces(company: CompanyRef, placeId: string | null): Promise<Found> {
  if (placeId) {
    // The listing an admin picked: read it directly.
    const p = await placesCall(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, { headers: { 'x-goog-fieldmask': 'id,rating,userRatingCount' } });
    if (p.userRatingCount === undefined) throw new Error('Google has no rating for the chosen listing');
    return { count: Number(p.userRatingCount), rating: Math.round(Number(p.rating ?? 0) * 10) / 10, method: 'Google Places API (chosen listing)' };
  }
  if (!hostOf(company.website)) throw new Error('Add the company website first, or pick the Google listing here');
  // Of the listings whose website is the company's own, the one with the most reviews is the main office.
  const best = (await googleCandidates(company)).find((c) => c.websiteMatches && c.count > 0);
  if (!best) throw new Error('No Google listing with this company\'s website was found. Pick the listing here.');
  return { count: best.count, rating: best.rating, method: 'Google Places API' };
}

async function viaTrustpilotApi(url: string): Promise<Found | null> {
  const key = process.env.TRUSTPILOT_API_KEY;
  if (!key) return null;
  const m = url.match(/trustpilot\.com\/review\/([^/?#]+)/i);
  if (!m) return null;
  const res = await fetch(`https://api.trustpilot.com/v1/business-units/find?name=${encodeURIComponent(m[1])}`, { headers: { apikey: key }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Trustpilot API answered HTTP ${res.status}`);
  const d: any = await res.json();
  if (d.numberOfReviews === undefined) throw new Error('Trustpilot API returned no review count');
  const count = typeof d.numberOfReviews === 'object' ? Number(d.numberOfReviews.total) : Number(d.numberOfReviews);
  return { count, rating: Math.round(Number(d.score?.stars ?? d.score?.trustScore ?? 0) * 10) / 10, method: 'Trustpilot API' };
}

export type CompanyRef = { name: string; location: string | null; website: string | null };

export async function readSource(platform: string, url: string, company: CompanyRef, placeId: string | null = null): Promise<Found> {
  if (platform === 'google') return viaGooglePlaces(company, placeId);
  if (platform === 'trustpilot') { const r = await viaTrustpilotApi(url); if (r) return r; }
  const html = await fetchPage(platform, url);
  const r = parseRatingFromHtml(html);
  if (!r) throw new Error('No rating data found on the page');
  return { ...r, method: 'Profile page' };
}

/* ---------- Checking sources ---------- */

/**
 * Checks one source and stores the result. Returns the stored row.
 * - A rejected link is never read.
 * - A link an admin has not approved yet stays pending: the number read is stored for the
 *   admin to see, but counts only after the admin approves the link (so nobody can claim
 *   another company's profile).
 * - Once approved, later reads update the number automatically.
 * - A page that shows 0 reviews never replaces an existing number.
 * - A verified number that would drop by more than half is kept; the admin checks it by hand.
 */
export async function checkSource(id: string) {
  const s = await one(`SELECT s.*, c.name AS company_name, c.location AS company_location, c.website AS company_website FROM company_review_sources s JOIN companies c ON c.id=s.company_id WHERE s.id=$1`, [id]);
  if (!s || s.status === 'rejected') return s ?? null;
  try {
    const f = await readSource(s.platform, s.url, { name: s.company_name, location: s.company_location, website: s.company_website }, s.place_id ?? null);
    if (f.count <= 0) throw new Error(Number(s.review_count) > 0 ? 'The page shows no reviews, so the old number was kept' : 'The page shows no reviews yet');
    const old = Number(s.review_count ?? 0);
    if (s.status === 'verified' && old > 0 && f.count < old / 2) throw new Error(`New count ${f.count} is less than half of ${old}, so the old number was kept. Check it by hand.`);
    await q(
      `UPDATE company_review_sources SET review_count=$2, rating=$3,
         verified_at = CASE WHEN status='verified' THEN now() ELSE verified_at END,
         auto_checked_at=now(), auto_status='ok', auto_error=NULL, auto_method=$4 WHERE id=$1 AND status<>'rejected'`,
      [id, f.count, Math.min(5, Math.max(0, f.rating)), f.method],
    );
  } catch (e: any) {
    await q(`UPDATE company_review_sources SET auto_checked_at=now(), auto_status='failed', auto_error=$2 WHERE id=$1`, [id, String(e?.message ?? e).slice(0, 300)]);
  }
  await recomputeReviewTotals(s.company_id);
  return one('SELECT * FROM company_review_sources WHERE id=$1', [id]);
}

/**
 * Daily run: every non-rejected source not checked in the last 20 hours. Google is checked
 * once a week to stay inside the free monthly Places API allowance. One request at a time,
 * with a pause between requests to the same site.
 */
export async function checkAllSources() {
  const rows = await q<{ id: string; platform: string }>(
    `SELECT id, platform FROM company_review_sources
      WHERE status <> 'rejected'
        AND (auto_checked_at IS NULL OR auto_checked_at < now() - CASE WHEN platform='google' THEN interval '7 days' ELSE interval '20 hours' END)
      ORDER BY platform, auto_checked_at NULLS FIRST`,
  );
  let ok = 0, failed = 0;
  for (const r of rows) {
    const row = await checkSource(r.id);
    if (row?.auto_status === 'ok') ok++; else failed++;
    await new Promise((res) => setTimeout(res, 3000));
  }
  return { checked: rows.length, ok, failed };
}
