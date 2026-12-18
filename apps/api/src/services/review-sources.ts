import { combineRatings, reviewPlatform, REVIEW_PLATFORMS } from '@benchhire/shared';
import { one, q } from '../lib/db';
import { config } from '../config';

/** Verified outside sources need a fresh count after this many days. */
export const SOURCE_STALE_DAYS = 90;

export function serializeSource(r: any) {
  const p = reviewPlatform(r.platform);
  return {
    id: r.id, platform: r.platform, name: p?.name ?? r.platform, url: r.url, reviewCount: Number(r.review_count), rating: Number(r.rating),
    status: r.status, adminNote: r.admin_note, submittedAt: r.submitted_at, verifiedAt: r.verified_at,
    autoCheckedAt: r.auto_checked_at ?? null, autoStatus: r.auto_status ?? null, autoError: r.auto_error ?? null, autoMethod: r.auto_method ?? null, placeId: r.place_id ?? null,
    stale: r.status === 'verified' && !!r.verified_at && Date.now() - new Date(r.verified_at).getTime() > SOURCE_STALE_DAYS * 86400000,
  };
}

/**
 * Per-platform review breakdown shown on the company pages: our own client reviews first,
 * then every verified outside source, in the fixed platform order.
 */
export function buildBreakdown(c: { rating_avg: any; review_count: any }, rows: { platform: string; url: string; review_count: any; rating: any }[]) {
  const order = REVIEW_PLATFORMS.map((p) => p.key as string);
  const sorted = [...rows].sort((a, b) => order.indexOf(a.platform) - order.indexOf(b.platform));
  const own = { platform: 'site', name: config.brandName, url: null as string | null, count: Number(c.review_count), rating: Number(c.rating_avg) };
  const sources = [
    own,
    ...sorted.map((r) => ({ platform: r.platform, name: reviewPlatform(r.platform)?.name ?? r.platform, url: r.url as string | null, count: Number(r.review_count), rating: Number(r.rating) })),
  ].filter((s) => s.count > 0);
  const { total, rating } = combineRatings(sources);
  return { total, rating, sources };
}

export async function reviewSummary(c: { id: string; rating_avg: any; review_count: any }) {
  const rows = await q(`SELECT platform, url, review_count, rating FROM company_review_sources WHERE company_id=$1 AND status='verified'`, [c.id]);
  return buildBreakdown(c, rows as any);
}

/** Breakdowns for many companies with one query (directory page). */
export async function reviewSummaries(companies: { id: string; rating_avg: any; review_count: any }[]) {
  const ids = companies.map((c) => c.id);
  const rows = ids.length ? await q(`SELECT company_id, platform, url, review_count, rating FROM company_review_sources WHERE company_id = ANY($1::uuid[]) AND status='verified'`, [ids]) : [];
  return new Map(companies.map((c) => [c.id, buildBreakdown(c, rows.filter((r: any) => r.company_id === c.id) as any)]));
}

/** Stores the combined total on the company row so lists can sort and filter by it. */
export async function recomputeReviewTotals(companyId: string) {
  const c = await one('SELECT id, rating_avg, review_count FROM companies WHERE id=$1', [companyId]);
  if (!c) return;
  const s = await reviewSummary(c);
  await q('UPDATE companies SET total_review_count=$2, total_rating=$3 WHERE id=$1', [companyId, s.total, s.rating]);
}
