import type { Metadata } from 'next';
import { CompanySuggestInput } from '@/components/company-suggest';
import { breadcrumbLd } from '@/lib/schema';
import Link from 'next/link';
import { REVIEW_PLATFORMS } from '@benchhire/shared';
import { api } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { BRAND, SITE_URL } from '@/lib/brand';
import { Empty, Icon, JsonLd } from '@/components/ui';
import { PlatformMark, ReviewBadge, type ReviewBreakdown } from '@/components/review-badge';
import '@/components/company-pages.css';

interface DirectoryCompany {
  id: string; name: string; slug: string; verified: boolean; technologies: string[]; services: string[]; location: string | null;
  hasLogo: boolean; featured: boolean; about: string | null; teamSize: string | null; yearsInBusiness: number | null; reviews: ReviewBreakdown;
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  return pageMetadata({
    path: '/companies',
    title: 'IT companies with bench developers for hire',
    description: 'Browse approved IT companies, their skills, services and client reviews. Open a company to see its full profile and verified review counts.',
    noindex: Object.values(sp).some(Boolean),
  });
}

function DirectoryCard({ c }: { c: DirectoryCompany }) {
  const facts = [c.location, c.teamSize ? `${c.teamSize} people` : null, c.yearsInBusiness ? `${c.yearsInBusiness} yrs in business` : null].filter(Boolean) as string[];
  const tags = (c.services.length ? c.services : c.technologies).slice(0, 4);
  return (
    <article className={`dir-card ${c.featured ? 'is-featured' : ''}`}>
      <div className="dir-card-top">
        <div className="logo-slot">{c.hasLogo ? <img src={`/api/public/companies/${c.slug}/logo`} alt="" loading="lazy" width={56} height={56} /> : c.name.charAt(0)}</div>
        <div className="dir-card-title">
          <h2><Link href={`/companies/${c.slug}`}>{c.name}</Link></h2>
          <div className="dir-card-badges">
            {c.verified && <span className="badge badge-ink"><Icon name="shield" size={12} /> Verified</span>}
            {c.featured && <span className="badge badge-copper">Featured</span>}
          </div>
          {facts.length > 0 && <p className="dir-card-facts">{facts.join(' · ')}</p>}
        </div>
      </div>
      {c.about && <p className="dir-card-about">{c.about}</p>}
      {tags.length > 0 && <div className="chips">{tags.map((t) => <span key={t} className="chip soft">{t}</span>)}</div>}
      <div className="dir-card-foot">
        <ReviewBadge data={c.reviews} companyName={c.name} />
        <Link href={`/companies/${c.slug}`} className="btn btn-outline btn-sm">View company<span className="visually-hidden">: {c.name}</span></Link>
      </div>
    </article>
  );
}

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  for (const k of ['q', 'tech', 'minRating', 'sort', 'page']) if (sp[k]) params.set(k, sp[k]!);
  const data = await api<{ total: number; page: number; pageSize: number; companies: DirectoryCompany[]; technologies: string[] }>(`/api/public/companies?${params}`, { revalidate: 30 });
  const pages = Math.ceil(data.total / data.pageSize);
  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v ? p.set(k, v) : p.delete(k);
    return `/companies${p.toString() ? `?${p}` : ''}`;
  };
  return (
    <>
      <JsonLd data={breadcrumbLd([{ label: 'Companies' }], '/companies')} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'IT companies', itemListElement: data.companies.map((c, i) => ({ '@type': 'ListItem', position: (data.page - 1) * data.pageSize + i + 1, name: c.name, url: `${SITE_URL}/companies/${c.slug}` })) }} />
      <section className="dir-hero">
        <div className="container">
          <p className="dir-eyebrow">Company directory</p>
          <h1>IT companies, with every review in one place</h1>
          <p className="dir-lead">See each company&apos;s full profile and its client reviews from {BRAND} and other review sites, added up into one rating. Tap a rating to see where the reviews come from.</p>
          <ul className="dir-platforms" aria-label="Review sites we count">
            {REVIEW_PLATFORMS.map((p) => <li key={p.key}><PlatformMark platform={p.key} name={p.name} size={22} /> {p.name}</li>)}
          </ul>
        </div>
      </section>
      <div className="container" style={{ padding: '24px 20px 60px' }}>
        <form className="toolbar dir-toolbar" method="get" action="/companies">
          <CompanySuggestInput className="input" name="q" defaultValue={sp.q ?? ''} placeholder="Company name, service or technology" ariaLabel="Search companies" />
          <select className="select" name="minRating" defaultValue={sp.minRating ?? ''} aria-label="Minimum rating">
            <option value="">Any rating</option>
            <option value="4.5">4.5 stars and up</option>
            <option value="4">4 stars and up</option>
            <option value="3">3 stars and up</option>
          </select>
          <select className="select" name="sort" defaultValue={sp.sort ?? 'best'} aria-label="Sort">
            <option value="best">Best overall</option>
            <option value="reviews">Most reviews</option>
            <option value="rating">Best rated</option>
            <option value="name">Name</option>
          </select>
          {sp.tech && <input type="hidden" name="tech" value={sp.tech} />}
          <button className="btn btn-primary" type="submit">Apply</button>
          {(sp.q || sp.tech || sp.minRating) && <Link href="/companies" className="btn btn-ghost">Clear</Link>}
        </form>
        {data.technologies.length > 0 && (
          <div className="chips" style={{ marginBottom: 22 }}>
            {data.technologies.slice(0, 14).map((t) => <Link key={t} href={link({ tech: sp.tech === t ? undefined : t, page: undefined })} className={`chip ${sp.tech === t ? 'on' : ''}`} aria-current={sp.tech === t ? 'true' : undefined}>{t}</Link>)}
          </div>
        )}
        <p className="small muted">{data.total} compan{data.total === 1 ? 'y' : 'ies'}</p>
        {data.companies.length === 0 ? (
          <Empty title="No companies matched" text="Try a different technology or clear the filters." />
        ) : (
          <div className="dir-grid">{data.companies.map((c) => <DirectoryCard key={c.id} c={c} />)}</div>
        )}
        {pages > 1 && (
          <nav className="pagination" aria-label="Pages">
            {Array.from({ length: pages }).map((_, i) => <Link key={i} href={link({ page: String(i + 1) })} className={`btn btn-sm ${data.page === i + 1 ? 'btn-primary' : 'btn-outline'}`}>{i + 1}</Link>)}
          </nav>
        )}
      </div>
    </>
  );
}
