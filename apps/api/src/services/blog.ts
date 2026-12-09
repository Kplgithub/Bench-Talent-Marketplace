import crypto from 'node:crypto';
import sanitizeHtml from 'sanitize-html';
import { slugify } from '@benchhire/shared';
import { one, q } from '../lib/db';
import { config } from '../config';

/* ------------------------------------------------------------------------ */
/* Content helpers                                                           */
/* ------------------------------------------------------------------------ */

const SANITIZE: sanitizeHtml.IOptions = {
  allowedTags: ['h2', 'h3', 'h4', 'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'img', 'figure', 'figcaption', 'pre', 'code', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'span', 'div'],
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'width', 'height', 'loading'],
    td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'],
    '*': ['class'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowProtocolRelative: false,
  transformTags: {
    a: (tag, attribs) => {
      const href = attribs.href ?? '';
      const external = /^https?:\/\//i.test(href) && !href.startsWith(config.publicSiteUrl);
      return { tagName: 'a', attribs: { ...attribs, ...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {}) } };
    },
    img: (tag, attribs) => ({ tagName: 'img', attribs: { ...attribs, loading: 'lazy' } }),
  },
};

export function cleanHtml(html: string): string {
  return sanitizeHtml(html, SANITIZE);
}

export function htmlToText(html: string): string {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, ' ').trim();
}

export function readingMinutes(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export async function uniqueSlug(title: string, ignoreId?: string | null): Promise<string> {
  const base = slugify(title).slice(0, 80) || 'post';
  let slug = base;
  for (let i = 2; i < 100; i++) {
    const clash = await one('SELECT id FROM blog_posts WHERE slug=$1', [slug]);
    if (!clash || clash.id === ignoreId) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
}

export async function refreshBlogSearch(postId: string) {
  await q(
    `UPDATE blog_posts SET search_tsv = setweight(to_tsvector('english', coalesce(title,'')), 'A') || setweight(to_tsvector('english', coalesce(excerpt,'')), 'B') || setweight(to_tsvector('english', array_to_string(tags, ' ')), 'B') || setweight(to_tsvector('english', left(body_text, 20000)), 'C') WHERE id=$1`,
    [postId],
  );
}

/* ------------------------------------------------------------------------ */
/* Serializers                                                               */
/* ------------------------------------------------------------------------ */

export function postSummary(p: any) {
  return {
    id: p.id, title: p.title, slug: p.slug, excerpt: p.excerpt, hasCover: !!p.cover_key, coverAlt: p.cover_alt,
    category: p.category_name ? { name: p.category_name, slug: p.category_slug } : null,
    tags: p.tags ?? [], authorName: p.author_name, publishedAt: p.published_at, readingMinutes: p.reading_minutes, status: p.status,
    viewCount: p.view_count, updatedAt: p.updated_at, createdAt: p.created_at,
  };
}

export function postFull(p: any) {
  return { ...postSummary(p), bodyHtml: p.body_html, seoTitle: p.seo_title, seoDescription: p.seo_description, categoryId: p.category_id };
}

export const POST_SELECT = `SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM blog_posts p LEFT JOIN blog_categories c ON c.id=p.category_id`;
export const PUBLISHED_SQL = `p.status='published' AND p.published_at <= now()`;

/** Scheduled posts go live when their time comes. Runs from the job scheduler and before public reads. */
export async function publishDuePosts() {
  await q(`UPDATE blog_posts SET status='published', updated_at=now() WHERE status='scheduled' AND published_at <= now()`);
}

/* ------------------------------------------------------------------------ */
/* Analytics: privacy-safe view tracking                                     */
/* ------------------------------------------------------------------------ */

/** A daily salted hash of ip + user agent. It lets us count unique readers per day without storing an ip. */
export function visitorHash(ip: string, ua: string): string {
  const day = new Date().toISOString().slice(0, 10);
  return crypto.createHash('sha256').update(`${config.jwtSecret}|${day}|${ip}|${ua}`).digest('hex').slice(0, 32);
}

export function classifySource(referrer: string | undefined | null): { source: string; host: string | null } {
  if (!referrer) return { source: 'direct', host: null };
  let host: string;
  try { host = new URL(referrer).hostname.replace(/^www\./, '').toLowerCase(); } catch { return { source: 'direct', host: null }; }
  const site = (() => { try { return new URL(config.publicSiteUrl).hostname.replace(/^www\./, ''); } catch { return 'localhost'; } })();
  if (host === site || host === 'localhost') return { source: 'internal', host };
  if (/google\./.test(host)) return { source: 'google', host };
  if (/bing\.com/.test(host)) return { source: 'bing', host };
  if (/duckduckgo|yahoo\.|yandex/.test(host)) return { source: 'other-search', host };
  if (/whatsapp/.test(host)) return { source: 'whatsapp', host };
  if (/linkedin|lnkd\.in/.test(host)) return { source: 'linkedin', host };
  if (/facebook|fb\.com|fb\.me/.test(host)) return { source: 'facebook', host };
  if (/twitter|x\.com|t\.co$/.test(host)) return { source: 'twitter', host };
  if (/instagram/.test(host)) return { source: 'instagram', host };
  if (/youtube|youtu\.be/.test(host)) return { source: 'youtube', host };
  if (/telegram|t\.me$/.test(host)) return { source: 'telegram', host };
  return { source: 'other', host };
}

export function classifyDevice(ua: string | undefined): string {
  const u = (ua ?? '').toLowerCase();
  if (/ipad|tablet|(android(?!.*mobile))/.test(u)) return 'tablet';
  if (/mobi|iphone|android/.test(u)) return 'mobile';
  return 'desktop';
}

export async function recordView(postId: string, input: { ip: string; ua: string; referrer?: string | null; utmSource?: string | null; country?: string | null; city?: string | null }) {
  const hash = visitorHash(input.ip, input.ua);
  const seen = await one(`SELECT 1 FROM blog_views WHERE post_id=$1 AND visitor_hash=$2 AND created_at > now() - interval '1 day' LIMIT 1`, [postId, hash]);
  let { source, host } = classifySource(input.referrer);
  if (input.utmSource) source = input.utmSource.toLowerCase().slice(0, 40);
  const v = await one(
    `INSERT INTO blog_views(post_id, visitor_hash, is_unique_day, source, referrer_host, device, country, city) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [postId, hash, !seen, source, host, classifyDevice(input.ua), input.country ?? null, input.city ?? null],
  );
  await q('UPDATE blog_posts SET view_count = view_count + 1 WHERE id=$1', [postId]);
  return v!.id as string;
}

export async function updateRead(viewId: string, readSeconds: number, scrollPercent: number) {
  const secs = Math.max(0, Math.min(3600, Math.round(readSeconds)));
  const pct = Math.max(0, Math.min(100, Math.round(scrollPercent)));
  await q(
    `UPDATE blog_views SET read_seconds = GREATEST(read_seconds, $2), scroll_percent = GREATEST(scroll_percent, $3), completed = completed OR $3 >= 90, updated_at = now() WHERE id=$1 AND created_at > now() - interval '12 hours'`,
    [viewId, secs, pct],
  );
}

export interface AnalyticsRange { from: Date; to: Date }

export function rangeFromQuery(query: any): AnalyticsRange {
  const days = Math.min(365, Math.max(1, Number(query.days) || 30));
  const to = query.to ? new Date(String(query.to)) : new Date();
  const from = query.from ? new Date(String(query.from)) : new Date(to.getTime() - days * 86400000);
  return { from: isNaN(from.getTime()) ? new Date(Date.now() - 30 * 86400000) : from, to: isNaN(to.getTime()) ? new Date() : to };
}

export async function blogAnalytics(range: AnalyticsRange, postId?: string | null) {
  const params: unknown[] = [range.from, range.to];
  let where = `v.created_at >= $1 AND v.created_at <= $2`;
  if (postId) { params.push(postId); where += ` AND v.post_id=$${params.length}`; }
  const [totals, daily, posts, sources, devices, countries, cities, referrers] = await Promise.all([
    one(`SELECT COUNT(*) AS views, COUNT(*) FILTER (WHERE is_unique_day) AS readers, COALESCE(AVG(read_seconds) FILTER (WHERE read_seconds > 0),0) AS avg_read, COALESCE(AVG(scroll_percent) FILTER (WHERE scroll_percent > 0),0) AS avg_scroll, COUNT(*) FILTER (WHERE completed) AS completed
            FROM blog_views v WHERE ${where}`, params),
    q(`SELECT date_trunc('day', v.created_at)::date AS day, COUNT(*) AS views, COUNT(*) FILTER (WHERE is_unique_day) AS readers, COALESCE(AVG(read_seconds) FILTER (WHERE read_seconds > 0),0) AS avg_read
         FROM blog_views v WHERE ${where} GROUP BY 1 ORDER BY 1`, params),
    q(`SELECT p.id, p.title, p.slug, p.status, p.published_at, COUNT(v.id) AS views, COUNT(v.id) FILTER (WHERE v.is_unique_day) AS readers, COALESCE(AVG(v.read_seconds) FILTER (WHERE v.read_seconds > 0),0) AS avg_read, COALESCE(AVG(v.scroll_percent) FILTER (WHERE v.scroll_percent > 0),0) AS avg_scroll, COUNT(v.id) FILTER (WHERE v.completed) AS completed
         FROM blog_posts p LEFT JOIN blog_views v ON v.post_id=p.id AND ${where} ${postId ? `WHERE p.id=$${params.length}` : ''} GROUP BY p.id ORDER BY views DESC, p.published_at DESC NULLS LAST LIMIT 100`, params),
    q(`SELECT v.source, COUNT(*) AS views FROM blog_views v WHERE ${where} GROUP BY 1 ORDER BY 2 DESC`, params),
    q(`SELECT v.device, COUNT(*) AS views FROM blog_views v WHERE ${where} GROUP BY 1 ORDER BY 2 DESC`, params),
    q(`SELECT COALESCE(v.country,'Unknown') AS country, COUNT(*) AS views FROM blog_views v WHERE ${where} GROUP BY 1 ORDER BY 2 DESC LIMIT 12`, params),
    q(`SELECT COALESCE(v.city,'Unknown') AS city, COUNT(*) AS views FROM blog_views v WHERE ${where} GROUP BY 1 ORDER BY 2 DESC LIMIT 12`, params),
    q(`SELECT v.referrer_host, COUNT(*) AS views FROM blog_views v WHERE ${where} AND v.referrer_host IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 12`, params),
  ]);
  const n = (x: any) => Number(x ?? 0);
  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString() },
    totals: { views: n(totals?.views), readers: n(totals?.readers), avgReadSeconds: Math.round(n(totals?.avg_read)), avgScrollPercent: Math.round(n(totals?.avg_scroll)), completed: n(totals?.completed) },
    daily: daily.map((d) => ({ day: d.day, views: n(d.views), readers: n(d.readers), avgReadSeconds: Math.round(n(d.avg_read)) })),
    posts: posts.map((p) => ({ id: p.id, title: p.title, slug: p.slug, status: p.status, publishedAt: p.published_at, views: n(p.views), readers: n(p.readers), avgReadSeconds: Math.round(n(p.avg_read)), avgScrollPercent: Math.round(n(p.avg_scroll)), completed: n(p.completed) })),
    sources: sources.map((s) => ({ source: s.source, views: n(s.views) })),
    devices: devices.map((d) => ({ device: d.device, views: n(d.views) })),
    countries: countries.map((c) => ({ country: c.country, views: n(c.views) })),
    cities: cities.map((c) => ({ city: c.city, views: n(c.views) })),
    referrers: referrers.map((r) => ({ host: r.referrer_host, views: n(r.views) })),
  };
}

export function toCsv(rows: Record<string, unknown>[], columns: string[]): string {
  const esc = (v: unknown) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [columns.join(','), ...rows.map((r) => columns.map((c) => esc(r[c])).join(','))].join('\n') + '\n';
}
