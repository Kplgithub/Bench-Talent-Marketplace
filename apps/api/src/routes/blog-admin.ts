import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { slugify } from '@benchhire/shared';
import { requireAdmin } from '../lib/auth';
import { one, q } from '../lib/db';
import { badRequest, notFound } from '../lib/errors';
import { deleteFile, MIME, newKey, putFile, sniff } from '../lib/storage';
import { blogAnalytics, cleanHtml, htmlToText, POST_SELECT, postFull, postSummary, rangeFromQuery, readingMinutes, refreshBlogSearch, toCsv, uniqueSlug } from '../services/blog';

export const blogAdminRouter = Router();
blogAdminRouter.use(requireAdmin('blog'));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 6 * 1024 * 1024 } });

/* ---------------- Categories ---------------- */

blogAdminRouter.get('/categories', async (_req, res) => {
  const rows = await q(`SELECT c.*, (SELECT COUNT(*) FROM blog_posts p WHERE p.category_id=c.id) AS posts FROM blog_categories c ORDER BY c.sort_order, c.name`);
  res.json({ categories: rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug, description: c.description, sortOrder: c.sort_order, posts: Number(c.posts) })) });
});

const categorySchema = z.object({ name: z.string().trim().min(2).max(60), description: z.string().trim().max(300).optional().nullable(), sortOrder: z.number().int().min(0).max(10000).default(100) });

blogAdminRouter.post('/categories', async (req, res) => {
  const b = categorySchema.parse(req.body);
  const r = await one('INSERT INTO blog_categories(name, slug, description, sort_order) VALUES ($1,$2,$3,$4) RETURNING id', [b.name, slugify(b.name), b.description ?? null, b.sortOrder]).catch((e) => { if (e.code === '23505') throw badRequest('A category with this name already exists.'); throw e; });
  res.status(201).json({ id: r!.id });
});

blogAdminRouter.put('/categories/:id', async (req, res) => {
  const b = categorySchema.parse(req.body);
  const r = await one('UPDATE blog_categories SET name=$2, slug=$3, description=$4, sort_order=$5 WHERE id=$1 RETURNING id', [Number(req.params.id), b.name, slugify(b.name), b.description ?? null, b.sortOrder]);
  if (!r) throw notFound();
  res.json({ ok: true });
});

blogAdminRouter.delete('/categories/:id', async (req, res) => {
  await q('DELETE FROM blog_categories WHERE id=$1', [Number(req.params.id)]);
  res.json({ ok: true });
});

/* ---------------- Posts ---------------- */

blogAdminRouter.get('/posts', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const size = 25;
  const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : null;
  const search = typeof req.query.q === 'string' && req.query.q ? `%${req.query.q}%` : null;
  const params: unknown[] = []; const where: string[] = ['1=1'];
  if (status) { params.push(status); where.push(`p.status=$${params.length}`); }
  if (search) { params.push(search); where.push(`(p.title ILIKE $${params.length} OR p.slug ILIKE $${params.length} OR p.author_name ILIKE $${params.length})`); }
  const rows = await q(`${POST_SELECT.replace('SELECT p.*', 'SELECT p.*, COUNT(*) OVER() AS total')} WHERE ${where.join(' AND ')} ORDER BY COALESCE(p.published_at, p.created_at) DESC LIMIT ${size} OFFSET ${(page - 1) * size}`, params);
  const counts = await one(`SELECT COUNT(*) FILTER (WHERE status='draft') AS draft, COUNT(*) FILTER (WHERE status='scheduled') AS scheduled, COUNT(*) FILTER (WHERE status='published') AS published, COUNT(*) FILTER (WHERE status='archived') AS archived FROM blog_posts`);
  res.json({ total: Number(rows[0]?.total ?? 0), page, size, posts: rows.map(postSummary), counts: { draft: Number(counts?.draft ?? 0), scheduled: Number(counts?.scheduled ?? 0), published: Number(counts?.published ?? 0), archived: Number(counts?.archived ?? 0) } });
});

blogAdminRouter.get('/posts/:id', async (req, res) => {
  const p = await one(`${POST_SELECT} WHERE p.id=$1`, [req.params.id]);
  if (!p) throw notFound();
  res.json({ post: postFull(p) });
});

const postSchema = z.object({
  title: z.string().trim().min(3).max(160),
  slug: z.string().trim().max(120).optional().nullable(),
  excerpt: z.string().trim().max(400).default(''),
  bodyHtml: z.string().max(400000).default(''),
  categoryId: z.number().int().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  authorName: z.string().trim().max(100).optional().nullable(),
  seoTitle: z.string().trim().max(120).optional().nullable(),
  seoDescription: z.string().trim().max(320).optional().nullable(),
  coverAlt: z.string().trim().max(200).optional().nullable(),
  status: z.enum(['draft', 'scheduled', 'published', 'archived']).default('draft'),
  publishedAt: z.string().optional().nullable(),
});

async function savePost(id: string | null, b: z.infer<typeof postSchema>, user: { id: string; name: string }) {
  const html = cleanHtml(b.bodyHtml);
  const text = htmlToText(html);
  const slug = b.slug ? await uniqueSlug(b.slug, id) : await uniqueSlug(b.title, id);
  let publishedAt: Date | null = b.publishedAt ? new Date(b.publishedAt) : null;
  if (publishedAt && isNaN(publishedAt.getTime())) throw badRequest('The publish date is not valid.');
  let status = b.status;
  if (status === 'published' && !publishedAt) publishedAt = new Date();
  if (status === 'published' && publishedAt && publishedAt.getTime() > Date.now() + 60000) status = 'scheduled';
  if (status === 'scheduled' && (!publishedAt || publishedAt.getTime() <= Date.now())) status = 'published';
  if (status === 'scheduled' && !publishedAt) throw badRequest('Choose a publish date and time to schedule the post.');
  const excerpt = b.excerpt || text.slice(0, 200);
  const params = [b.title, slug, excerpt, html, text, b.categoryId ?? null, b.tags, b.authorName || user.name, b.seoTitle || null, b.seoDescription || null, b.coverAlt || null, status, publishedAt, readingMinutes(text)];
  let row;
  if (id) {
    row = await one(`UPDATE blog_posts SET title=$1, slug=$2, excerpt=$3, body_html=$4, body_text=$5, category_id=$6, tags=$7, author_name=$8, seo_title=$9, seo_description=$10, cover_alt=$11, status=$12, published_at=$13, reading_minutes=$14, updated_at=now() WHERE id=$15 RETURNING id`, [...params, id]);
    if (!row) throw notFound();
  } else {
    row = await one(`INSERT INTO blog_posts(title, slug, excerpt, body_html, body_text, category_id, tags, author_name, seo_title, seo_description, cover_alt, status, published_at, reading_minutes, author_user_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`, [...params, user.id]);
  }
  await refreshBlogSearch(row!.id);
  await q('UPDATE blog_images SET post_id=$1 WHERE post_id IS NULL AND key = ANY($2)', [row!.id, [...html.matchAll(/\/api\/public\/blog\/images\/([\w./-]+)/g)].map((m) => m[1])]);
  return row!.id as string;
}

blogAdminRouter.post('/posts', async (req, res) => {
  const b = postSchema.parse(req.body);
  const id = await savePost(null, b, req.user!);
  const p = await one(`${POST_SELECT} WHERE p.id=$1`, [id]);
  res.status(201).json({ post: postFull(p) });
});

blogAdminRouter.put('/posts/:id', async (req, res) => {
  const b = postSchema.parse(req.body);
  await savePost(req.params.id, b, req.user!);
  const p = await one(`${POST_SELECT} WHERE p.id=$1`, [req.params.id]);
  res.json({ post: postFull(p) });
});

blogAdminRouter.post('/posts/:id/status', async (req, res) => {
  const { status } = z.object({ status: z.enum(['draft', 'published', 'archived']) }).parse(req.body);
  const r = await one(`UPDATE blog_posts SET status=$2, published_at = CASE WHEN $2='published' THEN COALESCE(published_at, now()) ELSE published_at END, updated_at=now() WHERE id=$1 RETURNING id`, [req.params.id, status]);
  if (!r) throw notFound();
  res.json({ ok: true });
});

blogAdminRouter.delete('/posts/:id', async (req, res) => {
  const p = await one('DELETE FROM blog_posts WHERE id=$1 RETURNING cover_key', [req.params.id]);
  if (!p) throw notFound();
  if (p.cover_key) await deleteFile(p.cover_key);
  res.json({ ok: true });
});

blogAdminRouter.post('/posts/:id/cover', upload.single('file'), async (req, res) => {
  if (!req.file) throw badRequest('Choose an image file.');
  const ext = sniff(req.file.buffer);
  if (!ext || !['.png', '.jpg', '.webp'].includes(ext)) throw badRequest('Upload a PNG, JPG or WebP image.');
  const p = await one('SELECT id, cover_key FROM blog_posts WHERE id=$1', [req.params.id]);
  if (!p) throw notFound();
  const key = newKey(`blog/covers/${p.id}`, ext);
  await putFile(key, req.file.buffer, MIME[ext]);
  if (p.cover_key) await deleteFile(p.cover_key);
  await q('UPDATE blog_posts SET cover_key=$2, updated_at=now() WHERE id=$1', [p.id, key]);
  res.json({ ok: true });
});

blogAdminRouter.delete('/posts/:id/cover', async (req, res) => {
  const p = await one('UPDATE blog_posts SET cover_key=NULL, updated_at=now() WHERE id=$1 RETURNING cover_key', [req.params.id]);
  if (p?.cover_key) await deleteFile(p.cover_key);
  res.json({ ok: true });
});

/** Inline images for the editor. Served publicly at /api/public/blog/images/:key. */
blogAdminRouter.post('/images', upload.single('file'), async (req, res) => {
  if (!req.file) throw badRequest('Choose an image file.');
  const ext = sniff(req.file.buffer);
  if (!ext || !['.png', '.jpg', '.webp'].includes(ext)) throw badRequest('Upload a PNG, JPG or WebP image.');
  const key = newKey('blog/inline', ext);
  await putFile(key, req.file.buffer, MIME[ext]);
  await q('INSERT INTO blog_images(key) VALUES ($1)', [key]);
  res.status(201).json({ url: `/api/public/blog/images/${key.replace(/^blog\/inline\//, '')}` });
});

/* ---------------- Analytics ---------------- */

blogAdminRouter.get('/analytics', async (req, res) => {
  const range = rangeFromQuery(req.query);
  const postId = typeof req.query.post === 'string' && req.query.post ? req.query.post : null;
  res.json(await blogAnalytics(range, postId));
});

blogAdminRouter.get('/analytics/export.csv', async (req, res) => {
  const range = rangeFromQuery(req.query);
  const type = String(req.query.type ?? 'posts');
  const a = await blogAnalytics(range, typeof req.query.post === 'string' && req.query.post ? req.query.post : null);
  let csv: string;
  if (type === 'daily') csv = toCsv(a.daily as any, ['day', 'views', 'readers', 'avgReadSeconds']);
  else if (type === 'sources') csv = toCsv(a.sources as any, ['source', 'views']);
  else csv = toCsv(a.posts as any, ['title', 'slug', 'status', 'publishedAt', 'views', 'readers', 'avgReadSeconds', 'avgScrollPercent', 'completed']);
  res.setHeader('content-type', 'text/csv; charset=utf-8');
  res.setHeader('content-disposition', `attachment; filename="blog-${type}-${range.from.toISOString().slice(0, 10)}-to-${range.to.toISOString().slice(0, 10)}.csv"`);
  res.send(csv);
});
