import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiOrNull, currentUser } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { buildMetadata, clip } from '@/lib/seo';
import { DevCard } from '@/components/cards';
import { Breadcrumbs, Icon, JsonLd, Stars } from '@/components/ui';
import { ReviewBadge, type ReviewBreakdown } from '@/components/review-badge';
import { formatDate } from '@/lib/format';
import { ReviewForm } from './review-form';
import '@/components/company-pages.css';

interface CompanyData {
  company: {
    id: string; name: string; slug: string; verified: boolean; technologies: string[]; services: string[]; industries: string[]; hasLogo: boolean;
    about: string | null; website: string | null; location: string | null; teamSize: string | null; yearsInBusiness: number | null; foundedYear?: number | null;
    createdAt: string; featured: boolean; ratingAvg: number; reviewCount: number; contactPerson?: string;
    trust?: { gstChecked: boolean; cinChecked: boolean; documentChecked: boolean; verifiedAt: string | null } | null;
  };
  reviewBreakdown: ReviewBreakdown;
  requiresLogin?: boolean;
  reviews?: { id: string; rating: number; title: string | null; body: string; createdAt: string; clientName: string }[];
  developers?: any[];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await apiOrNull<CompanyData>(`/api/public/companies/${slug}`, { revalidate: 60 });
  if (!data) return { title: 'Company not found' };
  const c = data.company;
  const r = data.reviewBreakdown;
  const rated = r.total > 0 ? ` Rated ${r.rating.toFixed(1)} from ${r.total} reviews across ${r.sources.length} platform${r.sources.length === 1 ? '' : 's'}.` : '';
  const skills = c.technologies.slice(0, 4).join(', ');
  return buildMetadata({
    path: `/companies/${c.slug}`,
    title: `${c.name}: IT company profile and reviews`,
    description: clip(`${c.name} is an approved IT company${c.location ? ` in ${c.location}` : ''}${skills ? ` working with ${skills}` : ''}.${rated}`),
    image: c.hasLogo ? { url: `/api/public/companies/${c.slug}/logo`, alt: `${c.name} logo` } : undefined,
  });
}

function Section({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section className="card co-section" id={id}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** What our team checked. The GST and CIN numbers themselves are never shown here. */
function TrustCard({ trust }: { trust: NonNullable<CompanyData['company']['trust']> | null }) {
  const checks = trust ? [
    trust.gstChecked && 'GST registration checked',
    trust.cinChecked && 'Company registration (CIN) checked',
    trust.documentChecked && 'Registration documents checked',
  ].filter(Boolean) as string[] : [];
  return (
    <section className="card co-side-card co-trust" id="trust" aria-labelledby="trust-h">
      <h2 id="trust-h"><Icon name="shield" size={18} /> Trust check</h2>
      {trust ? (
        <>
          <p className="co-trust-status is-verified"><Icon name="check" size={14} /> Verified company</p>
          {checks.length > 0 && <ul className="co-trust-list">{checks.map((t) => <li key={t}><Icon name="check" size={14} /> {t}</li>)}</ul>}
          <p className="tiny muted" style={{ marginBottom: 0 }}>{trust.verifiedAt ? `Verified by our team in ${new Date(trust.verifiedAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}. ` : 'Verified by our team. '}Registration numbers are kept private.</p>
        </>
      ) : (
        <>
          <p className="co-trust-status">Not verified yet</p>
          <p className="tiny muted" style={{ marginBottom: 0 }}>This company has not finished our GST and company registration check.</p>
        </>
      )}
    </section>
  );
}

export default async function CompanyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await currentUser();
  const data = await apiOrNull<CompanyData>(`/api/public/companies/${slug}`);
  if (!data) notFound();
  const c = data.company;
  const host = c.website ? c.website.replace(/^https?:\/\//, '').replace(/\/$/, '') : null;
  const facts: { label: string; value: string }[] = [
    c.location ? { label: 'Location', value: c.location } : null,
    c.teamSize ? { label: 'Team size', value: `${c.teamSize} people` } : null,
    c.yearsInBusiness ? { label: 'In business', value: `${c.yearsInBusiness} years` } : null,
    c.foundedYear ? { label: 'Founded', value: String(c.foundedYear) } : null,
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <>
      {/* Only reviews collected on this site go in structured data; search engines do not accept ratings gathered from other sites. */}
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'Organization', name: c.name, url: `${SITE_URL}/companies/${slug}`, ...(c.about ? { description: c.about.slice(0, 300) } : {}), ...(c.reviewCount > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: c.ratingAvg, reviewCount: c.reviewCount } } : {}) }} />

      <section className="co-hero">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Companies', href: '/companies' }, { label: c.name }]} />
          <div className="co-hero-main">
            <div className="logo-slot co-logo">{c.hasLogo ? <img src={`/api/public/companies/${slug}/logo`} alt={`${c.name} logo`} width={88} height={88} /> : c.name.charAt(0)}</div>
            <div className="co-hero-text">
              <div className="co-hero-badges">
                {c.verified && <a href="#trust" className="badge badge-ink co-verified-badge"><Icon name="shield" size={12} /> Verified company</a>}
                {c.featured && <span className="badge badge-copper">Featured</span>}
              </div>
              <h1>{c.name}</h1>
              <p className="co-hero-meta">
                {host && <a href={c.website!} target="_blank" rel="noopener noreferrer nofollow">{host} ↗</a>}
              </p>
            </div>
            <div className="co-hero-reviews">
              <ReviewBadge data={data.reviewBreakdown} companyName={c.name} size="lg" />
            </div>
          </div>
          <dl className="co-facts">
            {facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
          </dl>
        </div>
      </section>

      <div className="container co-body">
        <div className="co-main">
          <Section title={`About ${c.name}`}>
            <p className="co-about">{c.about || 'This company has not added a description yet.'}</p>
          </Section>
          {c.services.length > 0 && (
            <Section title="Services">
              <ul className="co-list">{c.services.map((s) => <li key={s}><Icon name="check" size={16} /> {s}</li>)}</ul>
            </Section>
          )}
          {(c.technologies.length > 0 || c.industries.length > 0) && (
            <Section title="Technologies and industries">
              {c.technologies.length > 0 && (
                <>
                  <h3 className="co-sub">Technologies</h3>
                  <div className="chips">{c.technologies.map((t) => <Link key={t} href={`/companies?tech=${encodeURIComponent(t)}`} className="chip soft">{t}</Link>)}</div>
                </>
              )}
              {c.industries.length > 0 && (
                <>
                  <h3 className="co-sub">Industries served</h3>
                  <div className="chips">{c.industries.map((t) => <span key={t} className="chip soft">{t}</span>)}</div>
                </>
              )}
            </Section>
          )}

          {data.requiresLogin ? (
            <section className="card co-locked">
              <Icon name="lock" size={26} />
              <h2>Sign in to read client reviews and see developers</h2>
              <p className="muted">Review texts and developer profiles from {c.name} are visible to signed-in clients.</p>
              <div className="co-locked-actions">
                <Link href={`/signup/client?next=/companies/${slug}`} className="btn btn-primary">Create a free client account</Link>
                <Link href={`/login?next=/companies/${slug}`} className="btn btn-outline">Log in</Link>
              </div>
            </section>
          ) : (
            <>
              <Section title="Client reviews on this site" id="reviews">
                {(data.reviews ?? []).length === 0 ? <p className="muted">No reviews here yet. Reviews appear after a client has worked with the company.</p> : (
                  <div className="co-reviews">
                    {data.reviews!.map((r) => (
                      <article key={r.id} className="co-review">
                        <Stars value={r.rating} />
                        {r.title && <p className="co-review-title">{r.title}</p>}
                        <p className="muted">{r.body}</p>
                        <p className="tiny muted">{r.clientName} · {formatDate(r.createdAt)}</p>
                      </article>
                    ))}
                  </div>
                )}
                {user?.role === 'client' && <ReviewForm companyId={c.id} companyName={c.name} />}
              </Section>
              {(data.developers ?? []).length > 0 && (
                <section className="co-devs" id="developers">
                  <h2>Developers from {c.name}</h2>
                  <div className="co-dev-grid">{data.developers!.map((d) => <DevCard key={d.id} d={d} />)}</div>
                </section>
              )}
            </>
          )}
        </div>

        <aside className="co-side">
          <TrustCard trust={c.verified ? c.trust ?? { gstChecked: false, cinChecked: false, documentChecked: false, verifiedAt: null } : null} />
          <div className="card co-side-card">
            <h2>Work with {c.name}</h2>
            {data.requiresLogin ? (
              <Link href={`/login?next=/companies/${slug}`} className="btn btn-primary co-side-btn">Log in to contact</Link>
            ) : (
              <>
                {c.contactPerson && <p className="small" style={{ margin: '12px 0 0' }}><span className="muted">Contact person:</span> {c.contactPerson}</p>}
                {(data.developers ?? []).length > 0 && <a href="#developers" className="btn btn-primary co-side-btn">See developers</a>}
              </>
            )}
            <p className="tiny muted" style={{ marginBottom: 0 }}>Phone, email and social profiles are not shown. Message the company from any of its developer profiles.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
