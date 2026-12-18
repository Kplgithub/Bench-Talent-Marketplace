import Link from 'next/link';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { api, getSiteInfo } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { BRAND, SITE_URL } from '@/lib/brand';
import { formatINR } from '@/lib/format';
import { SearchBox } from '@/components/search-box';
import { Icon, JsonLd, SectionHead, SkeletonCards, Stars } from '@/components/ui';
import { JdDemo } from '@/components/jd-demo';
import { Cities, ComparisonTable, HeroPreview } from '@/components/home-extras';
import { CompanyShowcase, CompanySlider, HireCard, Journey, RankedCompanies, RoleCards, SkillMeter, TechGrid } from '@/components/home-v3';
import { CtaBar } from '@/components/cta-bar';
import { ReviewCard, ReviewCardSkeleton, type PublicReview, type ReviewStats } from '@/components/review-card';
import './home.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: '/',
    absoluteTitle: true,
    title: `Hire bench developers from approved IT companies | ${BRAND}`,
    description: 'Find developers on the bench of approved IT companies by skill or by typing your job description. Shortlist for free, chat and hire on contract.',
  });
}

interface HomeData {
  wallCompanies?: { id: string; name: string; slug: string; verified: boolean; hasLogo: boolean }[];
  logoWall?: { heading: string; logos: { id: string; name: string; link: string | null; url: string }[] };
  content: any;
  faq: { q: string; a: string }[];
  testimonials: { name: string; role: string; quote: string }[];
  stats: { developers: number; companies: number; skills: number };
  featured: any[];
  topCompanies: any[];
  reviews: PublicReview[];
  reviewStats: ReviewStats;
  popularSkills: { name: string; slug: string }[];
  landingSkills: { name: string; slug: string }[];
  levels: { slug: string; label: string }[];
  skillCounts: { name: string; slug: string; count: number }[];
  roleCounts: Record<string, number>;
  cities: { location: string; companies: number; developers: number }[];
  spotlight: any | null;
}

const getHome = () => api<HomeData>('/api/public/home', { revalidate: 60 });

export default async function HomePage() {
  const info = await getSiteInfo();
  const home = await getHome();
  const c = home.content;

  return (
    <div className="h-page">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'Organization', name: info.site.siteName, url: SITE_URL,
        logo: info.site.logoUrl || `${SITE_URL}/icon-512.png`,
        contactPoint: { '@type': 'ContactPoint', email: info.site.contactEmail, contactType: 'customer support' },
        sameAs: Object.values(info.site.social ?? {}).filter(Boolean),
      }} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebSite', name: info.site.siteName, url: SITE_URL, potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' } }} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: home.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }} />

      {/* 1. Hero with search */}
      <section className="hero h-hero">
        <div className="container h-hero-grid">
          <div className="h-hero-copy">
            <span className="h-eyebrow">{c.hero.eyebrow}</span>
            <h1>{c.hero.title}</h1>
            <p className="lede">{c.hero.subtitle}</p>
            <SearchBox placeholder={c.hero.searchPlaceholder} />
            <ul className="h-trust">
              {c.hero.trustPoints.map((t: string) => <li key={t}><Icon name="check" size={15} />{t}</li>)}
            </ul>
          </div>
          <div className="h-hero-visual">
            <img className="h-hero-art h-hero-photo" src="/photos/two-developers-1200.webp" srcSet="/photos/two-developers-640.webp 640w, /photos/two-developers-1200.webp 1200w" sizes="(max-width: 960px) 100vw, 500px" alt="Two developers reviewing code together" width={1200} height={801} fetchPriority="high" decoding="async" />
            <HeroPreview dev={home.featured[0] ?? null} content={c.heroPreview} />
          </div>
        </div>
      </section>

      {/* 3. Companies on the platform, static logo wall */}
      {((home.logoWall?.logos.length ?? 0) > 0 || (home.wallCompanies?.length ?? 0) > 0) && (
        <section className="h-sec h-sec-tight">
          <div className="container">
            <h2 className="h-wall-title">{home.logoWall?.heading ?? `Some of the companies on ${BRAND}`}</h2>
            <CompanySlider companies={home.wallCompanies ?? []} logos={home.logoWall?.logos ?? []} />
          </div>
        </section>
      )}

      {/* 4. Popular technologies, all skills as image tiles */}
      <section className="h-sec alt">
        <div className="container">
          <SectionHead title={c.technologies.title} text={c.technologies.subtitle} />
          <TechGrid skills={techList(home)} landing={new Set(home.landingSkills.map((s) => s.slug))} />
        </div>
      </section>

      {/* 5. Skills on the bench (bars only) */}
      <section className="h-sec">
        <div className="container">
          <div className="h-head-row">
            <SectionHead title={c.skillsBench.title} text="The skills companies have the most developers free in right now. Pick one to see who is available." />
            <Link href="/search" className="btn btn-outline h-head-btn">Search all developers <Icon name="arrow" size={16} /></Link>
          </div>
          <SkillMeter skills={home.skillCounts.slice(0, 12)} />
        </div>
      </section>

      {/* 6. How hiring works */}
      <section className="h-sec alt">
        <div className="container">
          <SectionHead eyebrow="For clients" title={c.howHiring.title} text={c.howHiring.subtitle} />
          <div className="h-steps">
            {c.howHiring.steps.map((s: any, i: number) => (
              <div className="h-stepcard" key={s.title}>
                <span className="h-step-n">{String(i + 1).padStart(2, '0')}</span>
                <span className="h-step-icon"><Icon name={(['search', 'users', 'chat', 'briefcase'] as const)[i % 4]} size={20} /></span>
                <h3>{s.title}</h3><p>{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Search to start in one week */}
      <section className="h-sec h-journey-sec">
        <div className="container">
          <SectionHead eyebrow="One week" title={c.timeline.title} text={c.timeline.subtitle} />
          <Journey days={c.timeline.days} />
        </div>
      </section>

      {/* 8. Developers available now */}
      <section className="h-sec alt">
        <div className="container">
          <div className="h-head-row">
            <SectionHead title={c.featured.title} text={c.featured.subtitle} />
            <Link href="/search" className="btn btn-outline h-head-btn">See all developers <Icon name="arrow" size={16} /></Link>
          </div>
          <div className="h-devs">
            <Suspense fallback={<SkeletonCards n={6} height={300} />}>
              <Featured />
            </Suspense>
          </div>
        </div>
      </section>

      {/* 9. Hire by role */}
      <section className="h-sec">
        <div className="container">
          <SectionHead title={c.hireByRole.title} text={c.hireByRole.subtitle} />
          <RoleCards roles={c.hireByRole.roles} />
        </div>
      </section>

      {/* 10. Top-rated companies */}
      <section className="h-sec alt">
        <div className="container">
          <div className="h-head-row">
            <SectionHead title={c.topCompanies.title} text={c.topCompanies.subtitle} />
            <Link href="/companies" className="btn btn-outline h-head-btn">Search companies <Icon name="arrow" size={16} /></Link>
          </div>
          <Suspense fallback={<div className="h-companies"><SkeletonCards n={3} height={260} /></div>}>
            <TopCompanies />
          </Suspense>
        </div>
      </section>

      {/* 11. Companies behind the bench */}
      <section className="h-sec">
        <div className="container">
          <SectionHead eyebrow={c.spotlight.eyebrow} title={c.spotlight.title} text={c.spotlight.subtitle} />
          <CompanyShowcase c={home.spotlight} others={home.topCompanies.filter((x) => x.id !== home.spotlight?.id).slice(0, 4)} cta={c.spotlight.cta} />
        </div>
      </section>

      {/* 11b. One platform panel */}
      <section className="h-sec h-platform-sec">
        <div className="container">
          <div className="h-platform">
            <div className="h-platform-banner">
              <div>
                <span className="h-eyebrow">For IT companies</span>
                <h2>Developers between projects?</h2>
              </div>
              <p>List your bench, get found by clients searching by skill or job description, and approve each request before your details are shared.</p>
              <Link href="/signup/company" className="btn btn-primary">List your bench <Icon name="arrow" size={16} /></Link>
            </div>
            <h2 className="h-platform-title">One platform for the companies with a bench and the clients who hire from it</h2>
            <div className="h-platform-cols">
              <div><p><strong>Companies checked before they go live.</strong> Every IT company is reviewed by our team, and verified companies carry the blue tick.</p><Link href="/how-it-works">How companies are checked <Icon name="arrow" size={14} /></Link></div>
              <div><p><strong>Profiles you can rely on.</strong> A profile score rewards complete, verified details, so the strongest profiles rank first.</p><Link href="/for-companies">How the profile score works <Icon name="arrow" size={14} /></Link></div>
              <div><p><strong>Details shared only on approval.</strong> Clients shortlist, the company approves, then contact details open. If a developer is not hired, part of the fee comes back.</p><Link href="/how-it-works">How hiring works <Icon name="arrow" size={14} /></Link></div>
            </div>
            <div className="h-platform-media">
              <img src="/photos/team-lounge-1200.webp" srcSet="/photos/team-lounge-640.webp 640w, /photos/team-lounge-1200.webp 1200w, /photos/team-lounge-1600.webp 1600w" sizes="(max-width: 1240px) 92vw, 1150px" alt="A development team working together in an office" width={1200} height={800} loading="lazy" />
              <ul className="h-platform-tiers" aria-label="Experience levels">
                <li><span className="dot" style={{ background: '#2a7048' }} />Junior<em>0-2 yrs</em></li>
                <li className="on"><span className="dot" style={{ background: '#a35a32' }} />Mid-level<em>2-5 yrs</em><Icon name="check" size={15} /></li>
                <li><span className="dot" style={{ background: 'var(--ink)' }} />Senior<em>5+ yrs</em></li>
              </ul>
            </div>
            <div className="h-platform-foot">
              <div><p><strong>Built around the bench,</strong> with the tools both sides need from search to hire.</p><Link href="/search">Start a search <Icon name="arrow" size={14} /></Link></div>
              <ul className="h-platform-chips">
                {([['search', 'Match score'], ['file', 'JD matching'], ['list', 'Shortlist'], ['calendar', 'Interview cards'], ['shield', 'Verified companies'], ['star', 'Profile score'], ['bolt', 'Featured developers'], ['chat', 'Private chat'], ['lock', 'Contact privacy'], ['card', 'Refund if not hired']] as const).map(([ic, t]) => <li key={t}><Icon name={ic} size={15} />{t}</li>)}
              </ul>
            </div>
          </div>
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
            <div style={{ marginTop: 22 }}><Link href="/search?jd=1" className="btn btn-primary"><Icon name="file" size={16} /> Type a job description</Link></div>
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

      {/* 9. Benefits for clients: illustration + point list */}
      <section className="h-sec alt">
        <div className="container h-clients">
          <div className="h-clients-art">
            <img className="h-clients-photo" src="/photos/client-meeting-1200.webp" srcSet="/photos/client-meeting-640.webp 640w, /photos/client-meeting-1200.webp 1200w" sizes="(max-width: 960px) 100vw, 520px" alt="A client team meeting about a new hire" width={1200} height={801} loading="lazy" />
            <div className="h-clients-badge"><Icon name="check" size={16} /> Free for clients</div>
          </div>
          <div>
            <SectionHead eyebrow="Clients" title={c.clientBenefits.title} text={c.clientBenefits.subtitle} />
            <ul className="h-clients-list">
              {c.clientBenefits.points.map((p: any, i: number) => (
                <li key={p.title}><span className="ic"><Icon name={(['chat', 'list', 'calendar', 'lock'] as const)[i % 4]} size={20} /></span><div><h3>{p.title}</h3><p>{p.body}</p></div></li>
              ))}
            </ul>
            <Link href="/signup/client" className="btn btn-primary">Create a free client account <Icon name="arrow" size={16} /></Link>
          </div>
        </div>
      </section>

      {/* 10. Benefits for companies: dark band with one big tile */}
      <section className="h-sec h-cos">
        <div className="container">
          <div className="h-head-row">
            <SectionHead eyebrow="IT companies" title={c.companyBenefits.title} text={c.companyBenefits.subtitle} />
            <Link href="/signup/company" className="btn btn-copper h-head-btn">List your bench <Icon name="arrow" size={16} /></Link>
          </div>
          <div className="h-cos-grid">
            {c.companyBenefits.points.map((p: any, i: number) => (
              <div className={`h-cos-tile ${i === 0 ? 'big' : ''}`} key={p.title}>
                <span className="ic"><Icon name={(['briefcase', 'search', 'users', 'star'] as const)[i % 4]} size={i === 0 ? 26 : 20} /></span>
                <h3>{p.title}</h3><p>{p.body}</p>
                {i === 0 && <img src="/images/for-companies.svg" alt="" width={360} height={240} loading="lazy" />}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 11. How companies onboard: connected path */}
      <section className="h-sec">
        <div className="container">
          <SectionHead eyebrow="Onboarding" title={c.companyOnboard.title} />
          <ol className="h-path">
            {c.companyOnboard.steps.map((s: any, i: number) => (
              <li key={s.title}><span className="n">{String(i + 1).padStart(2, '0')}</span><h3>{s.title}</h3><p>{s.body}</p></li>
            ))}
          </ol>
          <div style={{ marginTop: 24 }}><Link href="/signup/company" className="btn btn-copper">List your bench <Icon name="arrow" size={16} /></Link></div>
        </div>
      </section>

      {/* 14. Hire by experience level: rising steps */}
      <section className="h-sec alt">
        <div className="container">
          <SectionHead title={c.hireByLevel.title} text="Pick the seniority you need. Each level opens the developers who fit it." />
          <div className="h-levels">
            {c.hireByLevel.levels.map((l: any, i: number) => (
              <Link key={l.slug} href={`/hire/level/${l.slug}`} className={`h-level lv${i + 1}`}>
                <span className="h-level-bars" aria-hidden="true">{[0, 1, 2].map((k) => <span key={k} className={k <= i ? 'on' : ''} />)}</span>
                <h3>{l.title}</h3><p>{l.body}</p>
                <span className="h-level-go">Browse {l.title.split(' ')[0].toLowerCase()} developers <Icon name="arrow" size={14} /></span>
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
          <Suspense fallback={<div className="h-reviews-loading"><span className="skeleton text h-reviews-skel" aria-hidden="true" /><div className="rv-grid"><ReviewCardSkeleton /><ReviewCardSkeleton /><ReviewCardSkeleton /></div></div>}>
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
            <Link href="/signup/company" className="btn btn-lg" style={{ background: '#fff', color: 'var(--on-light)' }}>{c.finalCta.listLabel}</Link>
          </div>
        </div>
      </section>
      <CtaBar />
    </div>
  );
}

/* ---- Streamed, data-driven pieces (grey skeletons while they load) ---- */

/** Every technology once: popular skills first, then the ones with a hire page. */
function techList(home: HomeData) {
  const seen = new Set<string>();
  return [...home.popularSkills, ...home.landingSkills].filter((s) => (seen.has(s.slug) ? false : (seen.add(s.slug), true)));
}

async function Featured() {
  const home = await getHome();
  if (home.featured.length === 0) return <p className="muted">Developers will appear here as companies list them.</p>;
  return <>{home.featured.map((d) => <HireCard key={d.id} d={d} />)}</>;
}

async function TopCompanies() {
  const home = await getHome();
  if (home.topCompanies.length === 0) return <p className="muted">Approved companies will appear here.</p>;
  return <RankedCompanies companies={[...home.topCompanies].sort((a, b) => b.ratingAvg - a.ratingAvg || b.reviewCount - a.reviewCount).slice(0, 3)} />;
}

async function Reviews({ empty }: { empty: string }) {
  const home = await getHome();
  const stats = home.reviewStats;
  if (home.reviews.length === 0) return <div className="h-reviews"><p className="muted h-reviews-empty" style={{ textAlign: 'center' }}>{empty}</p></div>;
  return (
    <div className="h-reviews">
      {stats && stats.count > 0 && (
        <p className="h-reviews-sum"><Stars value={stats.average} /> <strong>{stats.average.toFixed(1)} out of 5</strong> <span className="muted">from {stats.count} approved review{stats.count === 1 ? '' : 's'}</span></p>
      )}
      <div className="rv-grid">{home.reviews.slice(0, 6).map((r, i) => <ReviewCard key={i} r={r} />)}</div>
      <p className="h-reviews-more"><Link href="/reviews" className="btn">Read all client reviews</Link></p>
    </div>
  );
}
