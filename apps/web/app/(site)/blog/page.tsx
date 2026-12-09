import type { Metadata } from 'next';
import { breadcrumbLd } from '@/lib/schema';
import Link from 'next/link';
import { api, getSiteInfo } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { SITE_URL } from '@/lib/brand';
import { PostCard, type PostSummary } from '@/components/blog-cards';
import { Icon, JsonLd } from '@/components/ui';

interface ListData { total: number; page: number; size: number; posts: PostSummary[]; categories: { name: string; slug: string; count: number }[]; tags: { tag: string; count: number }[] }

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  const filtered = !!(sp.q || sp.category || sp.tag || (sp.page && sp.page !== '1'));
  const meta = await pageMetadata({
    path: '/blog',
    title: 'Blog: hiring bench developers and contract staffing',
    description: 'Practical guides on hiring contract developers from IT company benches, developer rates, remote teams and working with IT companies.',
    noindex: filtered,
  });
  return { ...meta, alternates: { ...meta.alternates, types: { 'application/rss+xml': `${SITE_URL}/blog/feed.xml` } } };
}

export default async function BlogPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const siteName = (await getSiteInfo()).site.siteName;
  const qs = new URLSearchParams();
  if (sp.q) qs.set('q', sp.q);
  if (sp.category) qs.set('category', sp.category);
  if (sp.tag) qs.set('tag', sp.tag);
  if (sp.page) qs.set('page', sp.page);
  qs.set('size', '12');
  const data = await api<ListData>(`/api/public/blog?${qs}`, { revalidate: 60 });
  const pages = Math.max(1, Math.ceil(data.total / data.size));
  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q: sp.q, category: sp.category, tag: sp.tag, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return `/blog${s ? `?${s}` : ''}`;
  };
  const filtered = !!(sp.q || sp.category || sp.tag);
  const [first, ...rest] = data.posts;

  const showSections = !filtered && data.page === 1;
  const sections = showSections
    ? await Promise.all(data.categories.slice(0, 4).map(async (c) => ({ c, posts: (await api<ListData>(`/api/public/blog?category=${c.slug}&size=4`, { revalidate: 60 })).posts.filter((x) => x.id !== first?.id).slice(0, 3) })))
    : [];

  return (
    <>
      <JsonLd data={breadcrumbLd([{ label: 'Blog' }], '/blog')} />
      <section className="blog-hero">
        <div className="container">
          <span className="blog-eyebrow">{siteName} blog</span>
          <h1>{sp.category ? data.categories.find((c) => c.slug === sp.category)?.name ?? 'Blog' : sp.tag ? `Tagged "${sp.tag}"` : 'Insights on hiring bench developers'}</h1>
          <p>Practical guides on hiring contract developers, rates, remote teams and working with IT companies.</p>
          <form action="/blog" className="blog-search" role="search">
            {sp.category && <input type="hidden" name="category" value={sp.category} />}
            <Icon name="search" size={16} />
            <input type="search" name="q" defaultValue={sp.q ?? ''} placeholder="Search articles" aria-label="Search articles" />
          </form>
          <nav className="blog-chips" aria-label="Categories">
            <Link href={link({ category: undefined, tag: undefined })} className={!sp.category && !sp.tag ? 'on' : ''}>All <span>{data.categories.reduce((n, c) => n + c.count, 0)}</span></Link>
            {data.categories.map((c) => <Link key={c.slug} href={link({ category: c.slug, tag: undefined })} className={sp.category === c.slug ? 'on' : ''}>{c.name} <span>{c.count}</span></Link>)}
          </nav>
        </div>
      </section>
      <div className="container" style={{ padding: '32px 20px 60px' }}>
        {data.posts.length === 0 ? (
          <div className="empty"><h3>No articles found</h3><p className="muted" style={{ margin: 0 }}>Try another word or <Link href="/blog">see all articles</Link>.</p></div>
        ) : (
          <>
            {showSections && first && <PostCard p={first} big />}
            {showSections ? (
              <>
                <div className="grid grid-3" style={{ marginTop: 24 }}>{rest.slice(0, 3).map((p) => <PostCard key={p.id} p={p} />)}</div>
                {sections.filter((x) => x.posts.length > 0).map(({ c, posts }) => (
                  <section key={c.slug} className="blog-section">
                    <div className="blog-section-head"><h2>{c.name}</h2><Link href={`/blog?category=${c.slug}`}>All {c.name.toLowerCase()} articles <span aria-hidden="true">→</span></Link></div>
                    <div className="grid grid-3">{posts.map((p) => <PostCard key={p.id} p={p} />)}</div>
                  </section>
                ))}
              </>
            ) : (
              <div className="grid grid-3">{data.posts.map((p) => <PostCard key={p.id} p={p} />)}</div>
            )}
          </>
        )}

      {pages > 1 && (
        <nav className="pagination" aria-label="Pages">
          {Array.from({ length: pages }).map((_, i) => <Link key={i} href={link({ page: i + 1 > 1 ? String(i + 1) : undefined })} className={`btn btn-sm ${data.page === i + 1 ? 'btn-primary' : 'btn-outline'}`} aria-current={data.page === i + 1 ? 'page' : undefined}>{i + 1}</Link>)}
        </nav>
      )}

      {data.tags.length > 0 && (
        <div style={{ marginTop: 36 }}>
          <p className="small muted" style={{ marginBottom: 8 }}>Browse by tag</p>
          <div className="chips">{data.tags.map(({ tag: t }) => <Link key={t} href={link({ tag: t, category: undefined })} className={`chip${sp.tag === t ? ' on' : ' soft'}`}>{t}</Link>)}</div>
        </div>
      )}
      <p className="tiny muted" style={{ marginTop: 24 }}><Link href="/blog/feed.xml">RSS feed</Link></p>
      </div>
    </>
  );
}
