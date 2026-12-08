import { api } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';

export const dynamic = 'force-dynamic';

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c] as string));

export async function GET() {
  const [feed, site] = await Promise.all([
    api<{ posts: { title: string; slug: string; excerpt: string; publishedAt: string; authorName: string; category: { name: string } | null }[] }>('/api/public/blog/feed', { revalidate: 300 }).catch(() => ({ posts: [] })),
    api<any>('/api/public/site', { revalidate: 300 }).catch(() => null),
  ]);
  const name = site?.site?.siteName ?? 'Blog';
  const items = feed.posts.map((p) => `<item><title>${esc(p.title)}</title><link>${SITE_URL}/blog/${p.slug}</link><guid>${SITE_URL}/blog/${p.slug}</guid><pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate><description>${esc(p.excerpt)}</description>${p.category ? `<category>${esc(p.category.name)}</category>` : ''}</item>`).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(name)} blog</title><link>${SITE_URL}/blog</link><atom:link href="${SITE_URL}/blog/feed.xml" rel="self" type="application/rss+xml"/><description>${esc(site?.site?.tagline ?? '')}</description><language>en-IN</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}
