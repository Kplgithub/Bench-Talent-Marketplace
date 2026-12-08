import Link from 'next/link';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { api, getSiteInfo, seoFor } from '@/lib/api';
import { BRAND, SITE_URL } from '@/lib/brand';
import { formatINR } from '@/lib/format';
import { SearchBox } from '@/components/search-box';
import { DevCard, CompanyCard } from '@/components/cards';
import { Icon, JsonLd, SectionHead, Skeleton, SkeletonCards, Stars } from '@/components/ui';
import { JdDemo } from '@/components/jd-demo';
import { Cities, CompaniesStrip, ComparisonTable, HeroPreview, RolesGrid, SkillsBench, Spotlight, Timeline } from '@/components/home-extras';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const [seo, info] = await Promise.all([seoFor('/'), getSiteInfo()]);
  return {
    title: { absolute: seo?.title || `${info.site.siteName}: hire bench developers from IT companies` },
    description: seo?.description || 'IT companies list the developers on their bench. Search by skill or upload a job description, chat with the company and hire within days.',
    alternates: { canonical: SITE_URL + '/' },
    robots: seo?.noindex ? { index: false } : undefined,
  };
}

interface HomeData {
  content: any;
  faq: { q: string; a: string }[];
  testimonials: { name: string; role: string; quote: string }[];
  stats: { developers: number; companies: number; skills: number };
  featured: any[];
  topCompanies: any[];
  reviews: { rating: number; title: string | null; body: string; createdAt: string; companyName: string; clientName: string; clientCompany: string | null }[];
  popularSkills: { name: string; slug: string }[];
  landingSkills: { name: string; slug: string }[];
  levels: { slug: string; label: string }[];
  skillCounts: { name: string; slug: string; count: number }[];
  roleCounts: Record<string, number>;
  cities: { location: string; companies: number; developers: number }[];
  spotlight: any | null;
}

const getHome = (lang: string) => api<HomeData>(`/api/public/home${lang === 'hi' ? '?lang=hi' : ''}`, { revalidate: 60 });

export default async function HomePage() {
  const info = await getSiteInfo();
  const home = await getHome(info.lang);
  const c = home.content;
  const price = info.pricing;

  return (
    <>
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'Organization', name: info.site.siteName, url: SITE_URL,
        contactPoint: { '@type': 'ContactPoint', email: info.site.contactEmail, telephone: info.site.contactPhone, contactType: 'customer support' },
        sameAs: Object.values(info.site.social ?? {}).filter(Boolean),
      }} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebSite', name: info.site.siteName, url: SITE_URL, potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' } }} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: home.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }} />

      {/* 1. Hero with search */}
      <section className="hero">
        <div className="container split">
          <div>
            <span className="section-head" style={{ marginBottom: 0 }}><span className="eyebrow">{c.hero.eyebrow}</span></span>
            <h1>{c.hero.title}</h1>
            <p className="lede">{c.hero.subtitle}</p>
            <SearchBox placeholder={c.hero.searchPlaceholder} />
            <ul className="trust">
              {c.hero.trustPoints.map((t: string) => <li key={t}><Icon name="check" size={16} />{t}</li>)}
            </ul>
          </div>
          <div className="hero-visual">
            <img className="hero-art" src="/images/hero-art.svg" alt="" width={800} height={560} loading="eager" decoding="async" />
            <HeroPreview dev={home.featured[0] ?? null} content={c.heroPreview} />
          </div>
        </div>
        <div className="container"><CompaniesStrip companies={home.topCompanies} label={c.heroPreview.companiesLabel} /></div>
      </section>

      {/* 2. Live numbers strip */}
      <section className="section alt" style={{ padding: '36px 0' }}>
        <div className="container">
          <Suspense fallback={<NumbersSkeleton />}>
            <Numbers labels={c.numbers} />
          </Suspense>
        </div>
      </section>

      {/* 3. Popular technologies */}
      <section className="section">
        <div className="container">
          <SectionHead title={c.technologies.title} text={c.technologies.subtitle} />
          <div className="chips">
            {home.popularSkills.map((s) => <Link key={s.slug} href={`/search?q=${encodeURIComponent(`Hire ${s.name} developer`)}`} className="chip">{s.name}</Link>)}
            <Link href="/search" className="chip">All skills <Icon name="arrow" size={14} /></Link>
          </div>
        </div>
      </section>

      {/* 3b. Skills on the bench (live counts) */}
      <section className="section alt">
        <div className="container">
          <SectionHead title={c.skillsBench.title} text={c.skillsBench.subtitle} />
          <SkillsBench skills={home.skillCounts} unit={c.skillsBench.unit} />
        </div>
      </section>

      {/* 4. How hiring works */}
      <section className="section pattern">
        <div className="container">
          <SectionHead eyebrow="For clients" title={c.howHiring.title} text={c.howHiring.subtitle} />
          <div className="steps">
            {c.howHiring.steps.map((s: any) => <div className="step" key={s.title}><h3>{s.title}</h3><p>{s.body}</p></div>)}
          </div>
        </div>
      </section>

      {/* 4b. Seven-day timeline */}
      <section className="section alt">
        <div className="container">
          <SectionHead title={c.timeline.title} text={c.timeline.subtitle} />
          <Timeline days={c.timeline.days} />
        </div>
      </section>

      {/* 5. Featured developers */}
      <section className="section">
        <div className="container">
          <SectionHead title={c.featured.title} text={c.featured.subtitle} />
          <div className="grid grid-3">
            <Suspense fallback={<SkeletonCards n={6} />}>
              <Featured />
            </Suspense>
          </div>
          <div style={{ marginTop: 22 }}><Link href="/search" className="btn btn-outline">See all developers <Icon name="arrow" size={16} /></Link></div>
        </div>
      </section>

      {/* 5b. Hire by role */}
      <section className="section pattern">
        <div className="container">
          <SectionHead title={c.hireByRole.title} text={c.hireByRole.subtitle} />
          <RolesGrid roles={c.hireByRole.roles} counts={home.roleCounts} />
        </div>
      </section>

      {/* 6. Top-rated companies */}
      <section className="section alt">
        <div className="container">
          <SectionHead title={c.topCompanies.title} text={c.topCompanies.subtitle} />
          <div className="grid grid-3">
            <Suspense fallback={<SkeletonCards n={3} height={150} />}>
              <TopCompanies />
            </Suspense>
          </div>
          <div style={{ marginTop: 22 }}><Link href="/companies" className="btn btn-outline">Search companies <Icon name="arrow" size={16} /></Link></div>
        </div>
      </section>

      {/* 6b. Company spotlight */}
      <section className="section">
        <div className="container">
          <SectionHead eyebrow={c.spotlight.eyebrow} title={c.spotlight.title} text={c.spotlight.subtitle} />
          <Spotlight c={home.spotlight} cta={c.spotlight.cta} />
        </div>
      </section>

      {/* 7. JD matching */}
      <section className="section alt">
        <div className="container split reverse">
          <div>
            <SectionHead eyebrow="Job description matching" title={c.jdMatching.title} text={c.jdMatching.subtitle} />
            <div className="grid" style={{ gap: 14 }}>
              {c.jdMatching.points.map((p: any, i: number) => (
                <div className="feature" key={p.title}><span className="num">{i + 1}</span><div><h3>{p.title}</h3><p>{p.body}</p></div></div>
              ))}
            </div>
            <div style={{ marginTop: 22 }}><Link href="/search?jd=1" className="btn btn-primary"><Icon name="upload" size={16} /> Upload a job description</Link></div>
          </div>
          <JdDemo />
        </div>
      </section>

      {/* 8. Why hire bench developers */}
      <section className="section ink">
        <div className="container">
          <SectionHead title={c.whyBench.title} text={c.whyBench.subtitle} />
          <div className="grid grid-4">
            {c.whyBench.points.map((p: any, i: number) => (
              <div className="point" key={p.title}><span className="icon"><Icon name={(['bolt', 'shield', 'clock', 'users'] as const)[i % 4]} /></span><h3>{p.title}</h3><p>{p.body}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* 8b. Comparison */}
      <section className="section alt">
        <div className="container">
          <SectionHead title={c.comparison.title} text={c.comparison.subtitle} />
          <ComparisonTable columns={c.comparison.columns} rows={c.comparison.rows} />
        </div>
      </section>

      {/* 9. Benefits for clients */}
      <section className="section pattern">
        <div className="container">
          <SectionHead eyebrow="Clients" title={c.clientBenefits.title} text={c.clientBenefits.subtitle} />
          <div className="grid grid-4">
            {c.clientBenefits.points.map((p: any, i: number) => (
              <div className="point" key={p.title}><span className="icon"><Icon name={(['chat', 'list', 'calendar', 'lock'] as const)[i % 4]} /></span><h3>{p.title}</h3><p>{p.body}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. Benefits for companies */}
      <section className="section alt">
        <div className="container">
          <SectionHead eyebrow="IT companies" title={c.companyBenefits.title} text={c.companyBenefits.subtitle} />
          <div className="grid grid-4">
            {c.companyBenefits.points.map((p: any, i: number) => (
              <div className="point" key={p.title}><span className="icon"><Icon name={(['briefcase', 'search', 'users', 'star'] as const)[i % 4]} /></span><h3>{p.title}</h3><p>{p.body}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* 11. How companies onboard */}
      <section className="section">
        <div className="container">
          <SectionHead eyebrow="Onboarding" title={c.companyOnboard.title} />
          <div className="steps">
            {c.companyOnboard.steps.map((s: any) => <div className="step" key={s.title}><h3>{s.title}</h3><p>{s.body}</p></div>)}
          </div>
          <div style={{ marginTop: 22 }}><Link href="/signup/company" className="btn btn-copper">List your bench <Icon name="arrow" size={16} /></Link></div>
        </div>
      </section>

      {/* 12. Plans for companies */}
      <section className="section alt">
        <div className="container split">
          <div>
            <SectionHead eyebrow="Pricing" title={c.plans.title} text={c.plans.subtitle} />
            <ul className="check-list">
              {c.plans.points.map((p: string) => <li key={p}><Icon name="check" size={16} />{p.replace('half the fee', `${price.refundPercent}% of the fee`)}</li>)}
            </ul>
          </div>
          <div className="price-card">
            <span className="eyebrow" style={{ color: 'var(--copper)', fontWeight: 700, fontSize: '0.8rem', letterSpacing: '0.12em', textTransform: 'uppercase' }}>Per developer</span>
            <div className="price" style={{ marginTop: 8 }}>{formatINR(price.pricePerDeveloperPaise)} <small>/ developer / month</small></div>
            <p className="muted" style={{ marginTop: 10 }}>Choose how many developers to list. Pay at checkout, add more slots any time from your Billing tab.</p>
            <Link href="/pricing" className="btn btn-primary">See pricing details</Link>
          </div>
        </div>
      </section>

      {/* 13. Hire by technology */}
      <section className="section">
        <div className="container">
          <SectionHead title={c.hireByTech.title} text={c.hireByTech.subtitle} />
          <div className="grid grid-4" style={{ gap: 12 }}>
            {home.landingSkills.map((s) => (
              <Link key={s.slug} href={`/hire/${s.slug}`} className="card flat tech-card">
                <img className="tech-icon" src={`/icons/tech/${s.slug}.svg`} alt="" width={48} height={48} loading="lazy" />
                <span style={{ fontWeight: 600, color: 'var(--ink)' }}>Hire {s.name} developers</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 14. Hire by experience level */}
      <section className="section alt">
        <div className="container">
          <SectionHead title={c.hireByLevel.title} />
          <div className="grid grid-3">
            {c.hireByLevel.levels.map((l: any) => (
              <Link key={l.slug} href={`/hire/level/${l.slug}`} className="point" style={{ display: 'block' }}>
                <h3>{l.title}</h3><p>{l.body}</p>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 12, color: 'var(--copper-2)', fontWeight: 600 }}>Browse <Icon name="arrow" size={14} /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 15. Chat and interview preview */}
      <section className="section">
        <div className="container split">
          <div>
            <SectionHead eyebrow="Chat and interviews" title={c.chatPreview.title} text={c.chatPreview.subtitle} />
            <Link href="/signup/client" className="btn btn-primary">Create a free client account</Link>
          </div>
          <div className="chat-preview" aria-label="Example conversation">
            <div className="bubble client">We need an Angular developer for a 6-month portal project. Can Rohit start next week?</div>
            <div className="bubble company">Yes, Rohit is available from Monday. He worked on a similar claims portal last year. Would you like to interview him first?</div>
            <div className="interview-card">
              <div className="title"><Icon name="calendar" size={16} /> Interview scheduled</div>
              Thursday, 11:00 AM · Meeting link added by the client
            </div>
            <div className="bubble company">Confirmed. Rohit will join the call.</div>
          </div>
        </div>
      </section>

      {/* 16. Privacy and trust */}
      <section className="section alt">
        <div className="container">
          <div className="split privacy-split">
            <img className="privacy-art" src="/images/privacy.svg" alt="" width={400} height={400} loading="lazy" />
            <div>
              <SectionHead eyebrow="Privacy and trust" title={c.privacy.title} />
              <div className="grid" style={{ gap: 14 }}>
                {c.privacy.points.map((p: any, i: number) => (
                  <div className="point" key={p.title}><span className="icon"><Icon name={(['lock', 'shield', 'star'] as const)[i % 3]} /></span><h3>{p.title}</h3><p>{p.body}</p></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 16b. Where the companies are */}
      <section className="section">
        <div className="container">
          <SectionHead title={c.cities.title} text={c.cities.subtitle} />
          <Cities cities={home.cities} />
        </div>
      </section>

      {/* 17. Reviews and ratings */}
      <section className="section alt">
        <div className="container">
          <SectionHead title={c.reviews.title} text={c.reviews.subtitle} />
          <Suspense fallback={<div className="grid grid-3"><SkeletonCards n={3} height={140} /></div>}>
            <Reviews empty={c.reviews.empty} />
          </Suspense>
        </div>
      </section>

      {/* 18. FAQ */}
      <section className="section alt">
        <div className="container">
          <SectionHead title={c.faq.title} center />
          <div className="faq">
            {home.faq.map((f) => (
              <details key={f.q}><summary>{f.q}</summary><div className="answer">{f.a}</div></details>
            ))}
          </div>
        </div>
      </section>

      {/* 19. Final call to action */}
      <section className="section ink">
        <div className="container" style={{ textAlign: 'center' }}>
          <h2 style={{ maxWidth: 20, minWidth: '100%', fontSize: 'clamp(1.8rem, 1.2rem + 2vw, 2.8rem)' }}>{c.finalCta.title}</h2>
          <p className="muted" style={{ fontSize: '1.1rem', maxWidth: 520, margin: '0 auto 24px' }}>{c.finalCta.subtitle}</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link href="/search" className="btn btn-copper btn-lg">{c.finalCta.hireLabel}</Link>
            <Link href="/signup/company" className="btn btn-lg" style={{ background: '#fff', color: 'var(--ink)' }}>{c.finalCta.listLabel}</Link>
          </div>
        </div>
      </section>
    </>
  );
}

/* ---- Streamed, data-driven pieces (grey skeletons while they load) ---- */

function NumbersSkeleton() {
  return (
    <div className="numbers">
      {[0, 1, 2].map((i) => <div className="number" key={i}><Skeleton kind="title" style={{ width: 90, height: 38 }} /><Skeleton kind="text" style={{ width: '70%' }} /></div>)}
    </div>
  );
}

async function Numbers({ labels }: { labels: any }) {
  const s = await api<{ developers: number; companies: number; skills: number }>('/api/public/stats', { revalidate: 30 });
  const items = [
    { value: s.developers, label: labels.developersLabel },
    { value: s.companies, label: labels.companiesLabel },
    { value: s.skills, label: labels.skillsLabel },
  ];
  return (
    <div className="numbers">
      {items.map((it) => <div className="number" key={it.label}><div className="value">{it.value.toLocaleString('en-IN')}</div><div className="label">{it.label}</div></div>)}
    </div>
  );
}

async function Featured() {
  const home = await getHome('en');
  if (home.featured.length === 0) return <p className="muted">Developers will appear here as companies list them.</p>;
  return <>{home.featured.map((d) => <DevCard key={d.id} d={d} />)}</>;
}

async function TopCompanies() {
  const home = await getHome('en');
  if (home.topCompanies.length === 0) return <p className="muted">Approved companies will appear here.</p>;
  return <>{home.topCompanies.map((c) => <CompanyCard key={c.id} c={c} />)}</>;
}

async function Reviews({ empty }: { empty: string }) {
  const home = await getHome('en');
  if (home.reviews.length === 0) return <p className="muted" style={{ textAlign: 'center' }}>{empty}</p>;
  return (
    <div className="grid grid-3">
      {home.reviews.map((r, i) => (
        <blockquote className="card" key={i} style={{ margin: 0 }}>
          <Stars value={r.rating} />
          {r.title && <p style={{ fontWeight: 700, color: 'var(--ink)', margin: '10px 0 4px' }}>{r.title}</p>}
          <p className="muted" style={{ margin: '6px 0 12px' }}>{r.body}</p>
          <footer className="small"><strong>{r.clientName}</strong>{r.clientCompany ? `, ${r.clientCompany}` : ''} <span className="muted">about {r.companyName}</span></footer>
        </blockquote>
      ))}
    </div>
  );
}
