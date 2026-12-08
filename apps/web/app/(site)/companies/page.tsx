import type { Metadata } from 'next';
import Link from 'next/link';
import { api, seoFor } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { CompanyCard, type CompanySummary } from '@/components/cards';
import { Empty, JsonLd } from '@/components/ui';

export async function generateMetadata(): Promise<Metadata> {
  const seo = await seoFor('/companies');
  return {
    title: seo?.title || 'IT companies with developers on the bench',
    description: seo?.description || 'Browse approved IT companies ranked by profile quality and client reviews, and see how many developers each has available.',
    alternates: { canonical: `${SITE_URL}/companies` },
    robots: seo?.noindex ? { index: false } : undefined,
  };
}

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  for (const k of ['q', 'tech', 'minRating', 'minDevelopers', 'sort', 'page']) if (sp[k]) params.set(k, sp[k]!);
  const data = await api<{ total: number; page: number; pageSize: number; companies: CompanySummary[]; technologies: string[] }>(`/api/public/companies?${params}`, { revalidate: 30 });
  const pages = Math.ceil(data.total / data.pageSize);
  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v ? p.set(k, v) : p.delete(k);
    return `/companies${p.toString() ? `?${p}` : ''}`;
  };
  return (
    <div className="container" style={{ padding: '32px 20px 60px' }}>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Top-rated IT companies', itemListElement: data.companies.map((c, i) => ({ '@type': 'ListItem', position: (data.page - 1) * data.pageSize + i + 1, name: c.name, url: `${SITE_URL}/companies/${c.slug}` })) }} />
      <div className="page-head">
        <div>
          <h1>Companies</h1>
          <p>Approved IT companies, ranked by profile quality and what clients say about them.</p>
        </div>
      </div>
      <form className="toolbar" method="get" action="/companies">
        <input className="input" type="search" name="q" defaultValue={sp.q ?? ''} placeholder="Company name or technology" aria-label="Search companies" />
        <select className="select" name="minRating" defaultValue={sp.minRating ?? ''} aria-label="Minimum rating">
          <option value="">Any rating</option>
          <option value="4">4 stars and up</option>
          <option value="3">3 stars and up</option>
        </select>
        <select className="select" name="minDevelopers" defaultValue={sp.minDevelopers ?? ''} aria-label="Bench size">
          <option value="">Any bench size</option>
          <option value="1">1+ developers</option>
          <option value="3">3+ developers</option>
          <option value="5">5+ developers</option>
          <option value="10">10+ developers</option>
        </select>
        <select className="select" name="sort" defaultValue={sp.sort ?? 'best'} aria-label="Sort">
          <option value="best">Best overall</option>
          <option value="rating">Best rated</option>
          <option value="developers">Most developers</option>
          <option value="name">Name</option>
        </select>
        {sp.tech && <input type="hidden" name="tech" value={sp.tech} />}
        <button className="btn btn-primary" type="submit">Apply</button>
        {(sp.q || sp.tech || sp.minRating || sp.minDevelopers) && <Link href="/companies" className="btn btn-ghost">Clear</Link>}
      </form>
      {data.technologies.length > 0 && (
        <div className="chips" style={{ marginBottom: 22 }}>
          {data.technologies.slice(0, 14).map((t) => <Link key={t} href={link({ tech: sp.tech === t ? undefined : t, page: undefined })} className={`chip ${sp.tech === t ? 'badge-ink' : ''}`} style={sp.tech === t ? { background: 'var(--ink)', color: '#fff', borderColor: 'var(--ink)' } : undefined}>{t}</Link>)}
        </div>
      )}
      <p className="small muted">{data.total} compan{data.total === 1 ? 'y' : 'ies'}</p>
      {data.companies.length === 0 ? (
        <Empty title="No companies matched" text="Try a different technology or clear the filters." />
      ) : (
        <div className="grid grid-2">{data.companies.map((c) => <CompanyCard key={c.id} c={c} />)}</div>
      )}
      {pages > 1 && (
        <nav className="pagination" aria-label="Pages">
          {Array.from({ length: pages }).map((_, i) => <Link key={i} href={link({ page: String(i + 1) })} className={`btn btn-sm ${data.page === i + 1 ? 'btn-primary' : 'btn-outline'}`}>{i + 1}</Link>)}
        </nav>
      )}
    </div>
  );
}
