import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiOrNull, currentUser } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { DevCard } from '@/components/cards';
import { Breadcrumbs, Icon, JsonLd, Stars } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { ReviewForm } from './review-form';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await apiOrNull<any>(`/api/public/companies/${slug}`, { revalidate: 60 });
  if (!data) return { title: 'Company not found' };
  const c = data.company;
  return {
    title: `${c.name}: ${c.developerCount} developer${c.developerCount === 1 ? '' : 's'} on the bench`,
    description: `${c.name} is an approved IT company${c.location ? ` in ${c.location}` : ''} with ${c.developerCount} developers available. Rated ${c.ratingAvg.toFixed(1)} by clients.`,
    alternates: { canonical: `${SITE_URL}/companies/${slug}` },
  };
}

export default async function CompanyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await currentUser();
  const data = await apiOrNull<any>(`/api/public/companies/${slug}`);
  if (!data) notFound();
  const c = data.company;

  return (
    <div className="container" style={{ padding: '32px 20px 60px' }}>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'Organization', name: c.name, url: `${SITE_URL}/companies/${slug}`, ...(c.reviewCount > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: c.ratingAvg, reviewCount: c.reviewCount } } : {}) }} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Companies', item: `${SITE_URL}/companies` }, { '@type': 'ListItem', position: 2, name: c.name, item: `${SITE_URL}/companies/${slug}` }] }} />
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Companies', href: '/companies' }, { label: c.name }]} />
      <div className="company-card" style={{ cursor: 'default', marginBottom: 24 }}>
        <div className="logo-slot" style={{ width: 72, height: 72 }}>{c.hasLogo ? <img src={`/api/public/companies/${slug}/logo`} alt={`${c.name} logo`} /> : c.name.charAt(0)}</div>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <h1 style={{ margin: 0, fontSize: '1.9rem' }}>{c.name}</h1>
            {c.verified && <span className="badge badge-ink"><Icon name="shield" size={12} /> Verified</span>}
          </div>
          <div style={{ margin: '6px 0' }}><Stars value={c.ratingAvg} count={c.reviewCount} /></div>
          <div className="muted small" style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <span>{c.developerCount} developer{c.developerCount === 1 ? '' : 's'} on bench</span>
            {c.location && <span>{c.location}</span>}
          </div>
          <div className="chips" style={{ marginTop: 10 }}>{c.technologies.map((t: string) => <Link key={t} href={`/companies?tech=${encodeURIComponent(t)}`} className="chip soft">{t}</Link>)}</div>
        </div>
      </div>

      {data.requiresLogin ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <Icon name="lock" size={28} />
          <h2 style={{ fontSize: '1.4rem', marginTop: 10 }}>Sign in to see the full company page</h2>
          <p className="muted">The company profile, its reviews and its developers are visible to signed-in clients.</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link href={`/signup/client?next=/companies/${slug}`} className="btn btn-primary">Create a free client account</Link>
            <Link href={`/login?next=/companies/${slug}`} className="btn btn-outline">Log in</Link>
          </div>
        </div>
      ) : (
        <div className="split" style={{ alignItems: 'flex-start' }}>
          <div>
            <section className="card" style={{ marginBottom: 20 }}>
              <h2 style={{ fontSize: '1.3rem' }}>About {c.name}</h2>
              <p className="muted">{c.about || 'This company has not added a description yet.'}</p>
              <dl className="kv">
                {c.website && <><dt>Website</dt><dd><a href={c.website} target="_blank" rel="noopener noreferrer nofollow">{c.website.replace(/^https?:\/\//, '')}</a></dd></>}
                {c.location && <><dt>Location</dt><dd>{c.location}</dd></>}
                {c.teamSize && <><dt>Team size</dt><dd>{c.teamSize}</dd></>}
                {c.yearsInBusiness ? <><dt>In business</dt><dd>{c.yearsInBusiness} years</dd></> : null}
                <dt>Contact person</dt><dd>{c.contactPerson}</dd>
                <dt>On the platform since</dt><dd>{formatDate(c.createdAt)}</dd>
              </dl>
              <p className="tiny muted" style={{ marginTop: 14, marginBottom: 0 }}>Phone, email and social profiles are not shown. Message the company from any of its developer profiles.</p>
            </section>
            <section className="card">
              <h2 style={{ fontSize: '1.3rem' }}>Client reviews</h2>
              {data.reviews.length === 0 ? <p className="muted">No reviews yet. Reviews appear after a client has had a real conversation with the company.</p> : (
                <div className="grid" style={{ gap: 14 }}>
                  {data.reviews.map((r: any) => (
                    <div key={r.id} style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
                      <Stars value={r.rating} />
                      {r.title && <p style={{ fontWeight: 700, color: 'var(--ink)', margin: '6px 0 2px' }}>{r.title}</p>}
                      <p className="muted" style={{ margin: '4px 0' }}>{r.body}</p>
                      <p className="tiny muted" style={{ margin: 0 }}>{r.clientName} · {formatDate(r.createdAt)}</p>
                    </div>
                  ))}
                </div>
              )}
              {user?.role === 'client' && <ReviewForm companyId={c.id} companyName={c.name} />}
            </section>
          </div>
          <div>
            <h2 style={{ fontSize: '1.3rem' }}>Developers on the bench</h2>
            {data.developers.length === 0 ? <p className="muted">No developers listed right now.</p> : (
              <div className="grid" style={{ gap: 14 }}>{data.developers.map((d: any) => <DevCard key={d.id} d={d} />)}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
