import type { Metadata } from 'next';
import Link from 'next/link';
import { api, seoFor } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { PostCard, type PostSummary } from '@/components/blog-cards';
import { Icon, SectionHead } from '@/components/ui';

interface ListData { total: number; page: number; size: number; posts: PostSummary[]; categories: { name: string; slug: string; count: number }[]; tags: { tag: string; count: number }[] }

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  const seo = await seoFor('/blog');
  const filtered = !!(sp.q || sp.category || sp.tag || (sp.page && sp.page !== '1'));
  return {
    title: seo?.title || 'Blog: hiring bench developers, pricing and platform updates',
    description: seo?.description || 'Practical guides on hiring contract developers from IT company benches, what rates include, and what is new on the platform.',
    alternates: { canonical: `${SITE_URL}/blog`, types: { 'application/rss+xml': `${SITE_URL}/blog/feed.xml` } },
    robots: filtered ? { index: false, follow: true } : seo?.noindex ? { index: false } : undefined,
  };
}

export default async function BlogPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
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

  return (
    <div className="container" style={{ padding: '32px 20px 60px' }}>
      <SectionHead eyebrow="Blog" title={sp.category ? data.categories.find((c) => c.slug === sp.category)?.name ?? 'Blog' : sp.tag ? `Tagged "${sp.tag}"` : 'Guides for hiring from the bench'} text="Short, practical reads for clients hiring contract developers and for companies listing their bench." />

      <div className="blog-toolbar">
        <form action="/blog" className="search-box" role="search" style={{ margin: 0 }}>
          {sp.category && <input type="hidden" name="category" value={sp.category} />}
          <input type="search" name="q" defaultValue={sp.q ?? ''} placeholder="Search articles" aria-label="Search articles" />
          <div className="actions"><button className="btn btn-copper" type="submit"><Icon name="search" size={16} /> Search</button></div>
        </form>
        <nav className="chips" aria-label="Categories">
          <Link href={link({ category: undefined, tag: undefined })} className={`chip${!sp.category && !sp.tag ? ' on' : ' soft'}`}>All</Link>
          {data.categories.map((c) => <Link key={c.slug} href={link({ category: c.slug, tag: undefined })} className={`chip${sp.category === c.slug ? ' on' : ' soft'}`}>{c.name} ({c.count})</Link>)}
        </nav>
      </div>

      {data.posts.length === 0 ? (
        <div className="empty"><h3>No articles found</h3><p className="muted" style={{ margin: 0 }}>Try another word or <Link href="/blog">see all articles</Link>.</p></div>
      ) : (
        <>
          {!filtered && data.page === 1 && first && <PostCard p={first} big />}
          <div className="grid grid-3" style={{ marginTop: 20 }}>
            {(!filtered && data.page === 1 ? rest : data.posts).map((p) => <PostCard key={p.id} p={p} />)}
          </div>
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
  );
}
