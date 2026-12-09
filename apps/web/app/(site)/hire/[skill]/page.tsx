import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiOrNull } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { formatINR } from '@/lib/format';
import { heroPhoto, hireContent, type HireItem } from '@/lib/hire-content';
import { HireCard } from '@/components/home-v3';
import { Breadcrumbs, Icon, JsonLd } from '@/components/ui';
import '../../home.css';
import '../hire.css';

interface Landing {
  skill: { name: string; slug: string };
  landing: { title: string; metaDescription: string; tagline: string; intro: string[]; sections: { heading: string; paragraphs: string[]; bullets?: string[] }[]; faq: { q: string; a: string }[]; related: string[] };
  total: number;
  developers: any[];
  related: { name: string; slug: string }[];
}

const load = (slug: string) => apiOrNull<Landing>(`/api/public/landing/skill/${slug}`, { revalidate: 120 });

export async function generateMetadata({ params }: { params: Promise<{ skill: string }> }): Promise<Metadata> {
  const { skill } = await params;
  const data = await load(skill);
  if (!data) return { title: 'Not found' };
  return {
    title: { absolute: `${data.landing.title} | Available now from approved IT companies` },
    description: data.landing.metaDescription,
    alternates: { canonical: `${SITE_URL}/hire/${skill}` },
    openGraph: { title: data.landing.title, description: data.landing.metaDescription },
  };
}

const BANDS = [
  { label: 'Up to 3 years', min: 0, max: 36 },
  { label: '3 to 6 years', min: 36, max: 72 },
  { label: '6 to 10 years', min: 72, max: 120 },
  { label: '10+ years', min: 120, max: 1200 },
];

function rateBands(devs: any[]) {
  return BANDS.map((b) => {
    const rates = devs.filter((d) => d.expMonths >= b.min && d.expMonths < b.max && d.rates?.monthlyPaise).map((d) => d.rates.monthlyPaise as number).sort((a, z) => a - z);
    if (rates.length === 0) return { ...b, range: null as string | null, median: null as string | null };
    const mid = rates[Math.floor(rates.length / 2)];
    return { ...b, range: rates.length > 1 ? `${formatINR(rates[0])} to ${formatINR(rates[rates.length - 1])}` : formatINR(rates[0]), median: formatINR(mid) };
  });
}

const STEPS = [
  { photo: 'client-meeting', title: 'Tell us what you need', text: 'Search by skill or type your job description. Every profile gets a match score.' },
  { photo: 'two-developers', title: 'Shortlist and talk', text: 'Shortlisting sends a request to the company. Once it approves, you chat in one thread.' },
  { photo: 'team-lounge', title: 'Interview and start', text: 'Send an interview time with your meeting link. Most bench developers join within days.' },
];

export default async function SkillLandingPage({ params }: { params: Promise<{ skill: string }> }) {
  const { skill } = await params;
  const data = await load(skill);
  if (!data) notFound();
  const { landing: L, skill: s } = data;
  const C = hireContent(s.slug);
  const photo = heroPhoto(s.slug);
  const relatedSlug = new Map(data.related.map((r) => [r.name.toLowerCase(), r.slug]));
  const work: HireItem[] = C?.work.items ?? (L.sections[0]?.bullets ?? []).map((b) => ({ title: b.split(/[,:]/)[0], text: b }));
  const checks: HireItem[] = C?.checks ?? (L.sections[1]?.bullets ?? []).map((b) => ({ title: b.split(/[,:]/)[0], text: b }));
  const alongside: HireItem[] = C?.alongside ?? data.related.slice(0, 6).map((r) => ({ title: r.name, text: `Often hired alongside ${s.name} on the same project.` }));
  const bands = rateBands(data.developers);
  const hasRates = bands.some((b) => b.range);
  const postHref = `/post-requirement?skill=${encodeURIComponent(s.name)}`;
  const searchHref = `/search?q=${encodeURIComponent(`Hire ${s.name} developer`)}`;

  return (
    <div className="h-page hp-page">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: L.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }} />
      {data.developers.length > 0 && <JsonLd data={{ '@context': 'https://schema.org', '@type': 'ItemList', name: L.title, numberOfItems: data.developers.length, itemListElement: data.developers.map((d: any, i: number) => ({ '@type': 'ListItem', position: i + 1, name: `${d.roleTitle} (${d.platformId ?? 'developer'})`, url: `${SITE_URL}/developers/${d.id}` })) }} />}
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL }, { '@type': 'ListItem', position: 2, name: 'Hire by technology', item: `${SITE_URL}/search` }, { '@type': 'ListItem', position: 3, name: L.title, item: `${SITE_URL}/hire/${skill}` }] }} />

      {/* 1. Hero */}
      <section className="hp-hero">
        <div className="container hp-hero-grid">
          <div className="hp-hero-copy">
            <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Find developers', href: '/search' }, { label: L.title }]} />
            <p className="hp-eyebrow"><img src={`/icons/brand/${s.slug}.svg`} alt="" width={18} height={18} /> {s.name} developers from IT company benches</p>
            <h1>Hire <span>{s.name}</span> developers</h1>
            <p className="hp-lede">{L.tagline} Interview this week and start without a notice period.</p>
            <div className="hp-hero-cta">
              <Link href={postHref} className="btn btn-copper">Post a {s.name} requirement <Icon name="arrow" size={16} /></Link>
              <a href="#profiles" className="btn hp-btn-ghost">See profiles</a>
            </div>
            <p className="hp-hero-note">Posting is free. Companies with matching developers send proposals, usually within a day or two.</p>
            {C && (
              <div className="hp-chips-wrap">
                <span className="hp-chips-label">Name any of these in your requirement</span>
                <div className="hp-chips">{C.chips.map((c) => <span key={c} className="hp-chip">{c}</span>)}</div>
              </div>
            )}
          </div>
          <figure className="hp-hero-media">
            <img src={`/photos/${photo}-1200.webp`} srcSet={`/photos/${photo}-640.webp 640w, /photos/${photo}-1200.webp 1200w`} sizes="(max-width: 900px) 100vw, 560px" alt={`${s.name} developers at work`} width={1200} height={800} fetchPriority="high" />
            <div className="hp-float hp-float-a"><img src={`/icons/brand/${s.slug}.svg`} alt="" width={28} height={28} /><div><strong>{s.name}</strong><span>Available now</span></div></div>
            <div className="hp-float hp-float-b"><Icon name="calendar" size={18} /><div><strong>Interview this week</strong><span>Book from the chat</span></div></div>
          </figure>
        </div>
      </section>

      {/* 2. Profiles */}
      <section className="hp-sec hp-alt" id="profiles">
        <div className="container">
          <div className="hp-head-row">
            <div>
              <p className="hp-kicker">Available now</p>
              <h2>{s.name} developers you can interview this week</h2>
              <p className="hp-sub">Profiles from approved IT companies, with experience, skills and the monthly rate the company asks. Sign up free to open a full profile.</p>
            </div>
            <Link href={searchHref} className="btn btn-outline">See all {s.name} developers <Icon name="arrow" size={16} /></Link>
          </div>
          {data.developers.length === 0 ? (
            <p className="muted">No {s.name} developers are listed at the moment. <Link href="/search">Try a related search</Link> or <Link href={postHref}>post a requirement</Link> and companies will reach out.</p>
          ) : (
            <div className="h-devs">{data.developers.slice(0, 6).map((d) => <HireCard key={d.id} d={d} />)}</div>
          )}
        </div>
      </section>

      {/* 3. What changed */}
      {C && (
        <section className="hp-sec">
          <div className="container">
            <p className="hp-kicker">What&apos;s new</p>
            <h2 className="hp-h2-wide">{C.changes.title}</h2>
            <p className="hp-sub">{C.changes.intro}</p>
            <div className="hp-changes">
              {C.changes.rows.map((r) => (
                <div key={r.topic} className="hp-change">
                  <h3>{r.topic}</h3>
                  <p>{r.detail}</p>
                  <p className="hp-ask"><strong>Ask:</strong> {r.ask}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. Kinds of work */}
      {work.length > 0 && (
        <section className="hp-sec hp-alt">
          <div className="container">
            <p className="hp-kicker">Kinds of work</p>
            <h2>{C?.work.title ?? `What ${s.name} developers on the bench work on`}</h2>
            <p className="hp-sub">{C?.work.intro ?? L.sections[0]?.paragraphs[0]}</p>
            <div className="hp-tiles">
              {work.map((w, i) => (
                <div key={w.title} className="hp-tile">
                  <span className="hp-tile-num">{String(i + 1).padStart(2, '0')}</span>
                  <h3>{w.title}</h3>
                  {w.text !== w.title && <p>{w.text}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. Tools table */}
      {C && (
        <section className="hp-sec">
          <div className="container">
            <p className="hp-kicker">Your stack</p>
            <h2>{C.tools.title}</h2>
            <p className="hp-sub">{C.tools.intro}</p>
            <div className="hp-table-wrap">
              <table className="hp-table">
                <thead><tr>{C.tools.cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                <tbody>
                  {C.tools.rows.map((r) => (
                    <tr key={r.name}><th scope="row">{r.name}</th><td>{r.holds}</td><td>{r.where}</td><td>{r.when}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* 6. Rates + post your role */}
      <section className="hp-sec hp-dark">
        <div className="container hp-rate-grid">
          <div>
            <p className="hp-kicker">Budget</p>
            <h2>What a {s.name} developer costs a month</h2>
            <p className="hp-sub">Monthly rates set by the companies for the {s.name} profiles on this page. You agree the final rate with the company directly.</p>
            {hasRates ? (
              <div className="hp-table-wrap">
                <table className="hp-table hp-table-dark">
                  <thead><tr><th scope="col">Experience</th><th scope="col">Typical range a month</th><th scope="col">Median a month</th></tr></thead>
                  <tbody>{bands.map((b) => <tr key={b.label}><th scope="row">{b.label}</th><td>{b.range ?? 'Ask the company'}</td><td>{b.median ?? '-'}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <p className="hp-sub">Rates are shared by the company in the chat once you shortlist a developer.</p>}
            <p className="hp-fine">For a quick estimate for any skill, try the <Link href="/solutions/rate-calculator">rate calculator</Link>.</p>
          </div>
          <form className="hp-post" action="/post-requirement" method="get">
            <h3>Post your {s.name} role</h3>
            <p>Posting is free. Companies with matching developers send proposals.</p>
            <input type="hidden" name="skill" value={s.name} />
            <label htmlFor="hp-years">Experience</label>
            <select id="hp-years" name="years" className="select" defaultValue="3">
              <option value="0">Any experience</option>
              <option value="1">1+ years</option>
              <option value="3">3+ years</option>
              <option value="6">6+ years</option>
              <option value="10">10+ years</option>
            </select>
            <label htmlFor="hp-eng">Engagement</label>
            <select id="hp-eng" name="engagement" className="select" defaultValue="full-time">
              <option value="full-time">Full-time</option>
              <option value="part-time">Part-time</option>
              <option value="both">Either</option>
            </select>
            <button className="btn btn-copper btn-block">Continue to the free requirement <Icon name="arrow" size={16} /></button>
            <span className="hp-post-note"><Icon name="lock" size={13} /> Your contact details stay hidden from companies.</span>
          </form>
        </div>
      </section>

      {/* 7. Six checks */}
      {checks.length > 0 && (
        <section className="hp-sec">
          <div className="container">
            <p className="hp-kicker">Shortlisting</p>
            <h2>{checks.length === 6 ? 'Six' : 'The'} things to check on a {s.name} developer&apos;s profile</h2>
            <div className="hp-checks">
              {checks.map((c, i) => (
                <div key={c.title} className="hp-check">
                  <span className="hp-check-num">{String(i + 1).padStart(2, '0')}</span>
                  <h3>{c.title}</h3>
                  {c.text !== c.title && <p>{c.text}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. Extra: how hiring works, with photos */}
      <section className="hp-sec hp-alt">
        <div className="container">
          <p className="hp-kicker">How it works</p>
          <h2>From search to start in about a week</h2>
          <div className="hp-steps">
            {STEPS.map((st, i) => (
              <figure key={st.title} className="hp-step">
                <img src={`/photos/${st.photo}-640.webp`} alt="" width={640} height={427} loading="lazy" />
                <figcaption><span className="hp-step-num">Step {i + 1}</span><h3>{st.title}</h3><p>{st.text}</p></figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Skills alongside */}
      {alongside.length > 0 && (
        <section className="hp-sec">
          <div className="container">
            <p className="hp-kicker">Hiring around {s.name}</p>
            <h2>Skills to hire alongside {s.name}</h2>
            <div className="hp-tiles">
              {alongside.map((a) => {
                const slug = relatedSlug.get(a.title.toLowerCase());
                return (
                  <div key={a.title} className="hp-tile">
                    <h3>{a.title}</h3>
                    <p>{a.text}</p>
                    {slug && <Link href={`/hire/${slug}`} className="hp-tile-link">Hire {a.title} developers <Icon name="arrow" size={14} /></Link>}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 10. Interview questions */}
      {C && (
        <section className="hp-sec hp-alt">
          <div className="container">
            <p className="hp-kicker">Technical round</p>
            <h2>{s.name} interview questions</h2>
            <p className="hp-sub">Five questions for the technical interview. Under each one is what a developer with real {s.name} experience will talk about.</p>
            <div className="hp-qs">
              {C.interview.map((q, i) => (
                <details key={q.title} className="hp-q" open={i === 0}>
                  <summary><span>Question {i + 1}</span>{q.title}</summary>
                  <p>{q.text}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 11. How to hire + versus */}
      <section className="hp-sec">
        <div className="container hp-two">
          <div>
            <h2>How to hire a {s.name} developer</h2>
            <p>{C?.howTo ?? L.intro[0]}</p>
            {!C && L.intro[1] && <p>{L.intro[1]}</p>}
          </div>
          <div>
            {C ? (<><h2>{C.versus.title}</h2><p>{C.versus.text}</p></>) : (<><h2>{L.sections[3]?.heading ?? 'Why companies list developers here'}</h2><p>{L.sections[3]?.paragraphs[0]}</p></>)}
          </div>
        </div>
      </section>

      {/* 12. Extra: FAQ */}
      <section className="hp-sec hp-alt">
        <div className="container">
          <h2 style={{ textAlign: 'center' }}>Questions about hiring {s.name} developers</h2>
          <div className="faq" style={{ marginTop: 24 }}>
            {L.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><div className="answer">{f.a}</div></details>)}
          </div>
        </div>
      </section>

      {/* 13. More roles + CTA band */}
      <section className="hp-sec hp-end">
        <div className="container">
          <h2>More roles to hire</h2>
          <div className="hp-more">
            {data.related.map((r) => <Link key={r.slug} href={`/hire/${r.slug}`} className="hp-more-chip"><img src={`/icons/brand/${r.slug}.svg`} alt="" width={16} height={16} loading="lazy" />Hire {r.name} developers</Link>)}
            <Link href="/search" className="hp-more-chip hp-more-all">All technologies <Icon name="arrow" size={14} /></Link>
          </div>
          <div className="hp-band">
            <div>
              <h2>Hire a {s.name} developer for your next release</h2>
              <p>Post the role free. Companies with {s.name} developers between projects apply, and you decide who to interview.</p>
            </div>
            <div className="hp-band-cta">
              <Link href={postHref} className="btn hp-btn-dark">Post a {s.name} requirement <Icon name="arrow" size={16} /></Link>
              <Link href={searchHref} className="btn hp-btn-light">Browse available developers</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
