import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, api, getSiteInfo } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { formatDate } from '@/lib/format';
import { Breadcrumbs, JsonLd } from '@/components/ui';
import { PostCard, type PostSummary } from '@/components/blog-cards';
import { ReadTracker } from './tracker';
import { ShareButtons } from './share';

interface PostFull extends PostSummary { bodyHtml: string; seoTitle: string | null; seoDescription: string | null; status: string; updatedAt: string }
interface Data { post: PostFull; related: PostSummary[]; prev: { title: string; slug: string } | null; next: { title: string; slug: string } | null }

async function load(slug: string): Promise<Data | null> {
  try { return await api<Data>(`/api/public/blog/${encodeURIComponent(slug)}`); } catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return { title: 'Article not found' };
  const p = data.post;
  const url = `${SITE_URL}/blog/${p.slug}`;
  const image = p.hasCover ? `${SITE_URL}/api/public/blog/${p.slug}/cover` : `${SITE_URL}/og.png`;
  return {
    title: p.seoTitle || p.title,
    description: p.seoDescription || p.excerpt,
    alternates: { canonical: url },
    robots: p.status !== 'published' ? { index: false, follow: false } : undefined,
    openGraph: { type: 'article', url, title: p.seoTitle || p.title, description: p.seoDescription || p.excerpt, publishedTime: p.publishedAt ?? undefined, modifiedTime: p.updatedAt, authors: [p.authorName], tags: p.tags, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: p.seoTitle || p.title, description: p.seoDescription || p.excerpt, images: [image] },
  };
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [data, info] = await Promise.all([load(slug), getSiteInfo()]);
  if (!data) notFound();
  const p = data.post;
  const url = `${SITE_URL}/blog/${p.slug}`;
  const image = p.hasCover ? `${SITE_URL}/api/public/blog/${p.slug}/cover` : `${SITE_URL}/og.png`;
  return (
    <article className="container article" style={{ padding: '32px 20px 60px' }}>
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.excerpt, image: [image], datePublished: p.publishedAt, dateModified: p.updatedAt,
        author: { '@type': 'Organization', name: p.authorName || info.site.siteName }, publisher: { '@type': 'Organization', name: info.site.siteName, logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo-mark.svg` } },
        mainEntityOfPage: url, keywords: p.tags.join(', '), articleSection: p.category?.name,
      }} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL }, { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` }, { '@type': 'ListItem', position: 3, name: p.title, item: url }] }} />
      {p.status === 'published' && <ReadTracker slug={p.slug} />}
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Blog', href: '/blog' }, ...(p.category ? [{ label: p.category.name, href: `/blog?category=${p.category.slug}` }] : []), { label: p.title }]} />
      {p.status !== 'published' && <div className="notice">Preview: this article is {p.status}. Only admins can see it.</div>}
      <header className="article-head">
        {p.category && <Link href={`/blog?category=${p.category.slug}`} className="badge badge-copper">{p.category.name}</Link>}
        <h1>{p.title}</h1>
        <p className="lead">{p.excerpt}</p>
        <div className="post-meta">
          <span>By {p.authorName || info.site.siteName}</span>
          <span><time dateTime={p.publishedAt ?? undefined}>{formatDate(p.publishedAt)}</time></span>
          <span>{p.readingMinutes} min read</span>
        </div>
      </header>
      {p.hasCover && <figure className="article-cover"><img src={`/api/public/blog/${p.slug}/cover`} alt={p.coverAlt ?? ''} width={1200} height={630} fetchPriority="high" /></figure>}
      <div id="article-body" className="prose article-body" dangerouslySetInnerHTML={{ __html: p.bodyHtml }} />
      <ShareButtons url={url} title={p.title} />
      {p.tags.length > 0 && <div className="chips" style={{ marginTop: 18 }}>{p.tags.map((t) => <Link key={t} href={`/blog?tag=${encodeURIComponent(t)}`} className="chip soft">{t}</Link>)}</div>}

      <aside className="author-box">
        <div className="author-mark" aria-hidden="true">{(p.authorName || info.site.siteName).charAt(0)}</div>
        <div>
          <strong>{p.authorName || info.site.siteName}</strong>
          <p className="small muted" style={{ margin: '4px 0 0' }}>Writing from {info.site.siteName}, the marketplace where IT companies list bench developers and clients hire them by the month.</p>
        </div>
      </aside>

      <nav className="article-nav" aria-label="More articles">
        {data.prev ? <Link href={`/blog/${data.prev.slug}`}><span className="tiny muted">Older</span><span>{data.prev.title}</span></Link> : <span />}
        {data.next ? <Link href={`/blog/${data.next.slug}`} style={{ textAlign: 'right' }}><span className="tiny muted">Newer</span><span>{data.next.title}</span></Link> : <span />}
      </nav>

      {data.related.length > 0 && (
        <section style={{ marginTop: 40 }}>
          <h2 style={{ fontSize: '1.5rem' }}>Related articles</h2>
          <div className="grid grid-3" style={{ marginTop: 12 }}>{data.related.map((r) => <PostCard key={r.id} p={r} />)}</div>
        </section>
      )}
      <div className="cta-strip">
        <div><strong>Looking for a developer this month?</strong><p className="small muted" style={{ margin: 0 }}>Search the bench of approved IT companies and chat with them directly.</p></div>
        <Link href="/search" className="btn btn-copper">Find developers</Link>
      </div>
    </article>
  );
}
