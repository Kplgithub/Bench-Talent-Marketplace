import { Router } from 'express';
import { z } from 'zod';
import { one, q } from '../lib/db';
import { notFound } from '../lib/errors';
import { getFile, MIME } from '../lib/storage';
import { POST_SELECT, PUBLISHED_SQL, postFull, postSummary, publishDuePosts, recordView, updateRead } from '../services/blog';

export const blogPublicRouter = Router();

blogPublicRouter.get('/', async (req, res) => {
  await publishDuePosts();
  const p = z.object({ q: z.string().trim().max(120).optional(), category: z.string().max(80).optional(), tag: z.string().max(40).optional(), page: z.coerce.number().int().min(1).default(1), size: z.coerce.number().int().min(1).max(50).default(12) }).parse(req.query);
  const params: unknown[] = []; const where = [PUBLISHED_SQL];
  if (p.q) { params.push(p.q); where.push(`(p.search_tsv @@ plainto_tsquery('english', $${params.length}) OR p.title ILIKE '%' || $${params.length} || '%')`); }
  if (p.category) { params.push(p.category); where.push(`c.slug=$${params.length}`); }
  if (p.tag) { params.push(p.tag); where.push(`$${params.length} = ANY(p.tags)`); }
  const [rows, categories, tags] = await Promise.all([
    q(`${POST_SELECT.replace('SELECT p.*', 'SELECT p.*, COUNT(*) OVER() AS total')} WHERE ${where.join(' AND ')} ORDER BY p.published_at DESC LIMIT ${p.size} OFFSET ${(p.page - 1) * p.size}`, params),
    q(`SELECT c.name, c.slug, COUNT(p.id) AS n FROM blog_categories c JOIN blog_posts p ON p.category_id=c.id AND ${PUBLISHED_SQL} GROUP BY c.id ORDER BY c.sort_order, c.name`),
    q(`SELECT t AS tag, COUNT(*) AS n FROM blog_posts p, unnest(p.tags) t WHERE ${PUBLISHED_SQL} GROUP BY t ORDER BY n DESC, t LIMIT 20`),
  ]);
  res.json({ total: Number(rows[0]?.total ?? 0), page: p.page, size: p.size, posts: rows.map(postSummary), categories: categories.map((c) => ({ name: c.name, slug: c.slug, count: Number(c.n) })), tags: tags.map((t) => ({ tag: t.tag, count: Number(t.n) })) });
});

blogPublicRouter.get('/feed', async (_req, res) => {
  await publishDuePosts();
  const rows = await q(`${POST_SELECT} WHERE ${PUBLISHED_SQL} ORDER BY p.published_at DESC LIMIT 30`);
  res.json({ posts: rows.map(postSummary) });
});

blogPublicRouter.get('/sitemap', async (_req, res) => {
  const rows = await q(`SELECT slug, updated_at, published_at FROM blog_posts p WHERE ${PUBLISHED_SQL} ORDER BY published_at DESC`);
  const cats = await q(`SELECT c.slug FROM blog_categories c WHERE EXISTS (SELECT 1 FROM blog_posts p WHERE p.category_id=c.id AND ${PUBLISHED_SQL})`);
  res.json({ posts: rows.map((r) => ({ slug: r.slug, updatedAt: r.updated_at })), categories: cats.map((c) => c.slug) });
});

blogPublicRouter.get('/images/:key', async (req, res) => {
  const key = `blog/inline/${req.params.key}`;
  const img = await one('SELECT key FROM blog_images WHERE key=$1', [key]);
  if (!img) throw notFound();
  const f = await getFile(key);
  res.setHeader('content-type', MIME[key.slice(key.lastIndexOf('.'))] ?? 'application/octet-stream');
  res.setHeader('cache-control', 'public, max-age=86400');
  res.send(f.body);
});

blogPublicRouter.get('/:slug', async (req, res) => {
  await publishDuePosts();
  const p = await one(`${POST_SELECT} WHERE p.slug=$1 AND (${PUBLISHED_SQL}${req.user?.role === 'admin' ? ` OR true` : ''})`, [req.params.slug]);
  if (!p) throw notFound('This article does not exist or is not published yet.');
  const related = await q(
    `${POST_SELECT} WHERE ${PUBLISHED_SQL} AND p.id<>$1 ORDER BY (p.category_id = $2) DESC, (SELECT COUNT(*) FROM unnest(p.tags) t WHERE t = ANY($3::text[])) DESC, p.published_at DESC LIMIT 3`,
    [p.id, p.category_id, p.tags ?? []],
  );
  const nav = await one(
    `SELECT (SELECT json_build_object('title', title, 'slug', slug) FROM blog_posts x WHERE ${PUBLISHED_SQL.replace(/p\./g, 'x.')} AND x.id <> $2 AND x.published_at <= $1 ORDER BY x.published_at DESC LIMIT 1) AS prev,
            (SELECT json_build_object('title', title, 'slug', slug) FROM blog_posts x WHERE ${PUBLISHED_SQL.replace(/p\./g, 'x.')} AND x.id <> $2 AND x.published_at >= $1 ORDER BY x.published_at ASC LIMIT 1) AS next`,
    [p.published_at ?? new Date(), p.id],
  );
  res.json({ post: postFull(p), related: related.map(postSummary), prev: nav?.prev ?? null, next: nav?.next ?? null });
});

blogPublicRouter.get('/:slug/cover', async (req, res) => {
  const p = await one('SELECT cover_key FROM blog_posts WHERE slug=$1', [req.params.slug]);
  if (!p?.cover_key) throw notFound();
  const f = await getFile(p.cover_key);
  res.setHeader('content-type', MIME[p.cover_key.slice(p.cover_key.lastIndexOf('.'))] ?? 'application/octet-stream');
  res.setHeader('cache-control', 'public, max-age=3600');
  res.send(f.body);
});

/** Called once by the article page when it loads. Returns a view id that the read beacon updates. */
blogPublicRouter.post('/:slug/view', async (req, res) => {
  const p = await one(`SELECT id FROM blog_posts p WHERE p.slug=$1 AND ${PUBLISHED_SQL}`, [req.params.slug]);
  if (!p) throw notFound();
  if (req.user?.role === 'admin') return res.json({ viewId: null });
  const b = z.object({ referrer: z.string().max(500).optional().nullable(), utmSource: z.string().max(40).optional().nullable() }).parse(req.body ?? {});
  const ip = (req.headers['x-forwarded-for']?.toString().split(',')[0] || req.socket.remoteAddress || '').trim();
  const country = (req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'] || req.headers['x-country'])?.toString() || null;
  const city = (req.headers['cf-ipcity'] || req.headers['x-vercel-ip-city'] || req.headers['x-city'])?.toString() || null;
  const viewId = await recordView(p.id, { ip, ua: req.headers['user-agent']?.toString() ?? '', referrer: b.referrer, utmSource: b.utmSource, country, city: city ? decodeURIComponent(city) : null });
  res.status(201).json({ viewId });
});

/** Read-progress beacon: seconds on page and how far the reader scrolled. Sent every 15 s and on leave. */
blogPublicRouter.post('/views/:id', async (req, res) => {
  const b = z.object({ readSeconds: z.number().min(0).max(3600), scrollPercent: z.number().min(0).max(100) }).parse(req.body ?? {});
  await updateRead(req.params.id, b.readSeconds, b.scrollPercent);
  res.json({ ok: true });
});
