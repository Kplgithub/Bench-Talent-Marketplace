import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiOrNull } from '@/lib/api';
import { BRAND, SITE_URL } from '@/lib/brand';
import { clip, pageMetadata } from '@/lib/seo';
import { faqLd } from '@/lib/schema';
import { rateBands } from '@/lib/rates';
import { HireCard } from '@/components/home-v3';
import { Breadcrumbs, Icon, JsonLd } from '@/components/ui';
import { CompanyList, FaqList, HeroStats, LevelMix, plural, SkillChips, type Levels, type PlaceCompany } from '@/components/place-blocks';
import '../../../../home.css';
import '../../../hire.css';
import '../../../../hire-developers-in/places.css';

interface Data {
  level: { slug: 'junior' | 'mid-level' | 'senior'; label: string; years: string };
  city: { slug: string; name: string; note: string; areas: string[]; work: string[]; state: { slug: string; name: string } | null };
  indexable: boolean;
  companies: PlaceCompany[];
  companyCount: number;
  developerCount: number;
  cityDeveloperCount: number;
  medianYears: number | null;
  levels: Levels;
  skills: { name: string; slug: string; count: number }[];
  otherCities: { slug: string; name: string; count: number }[];
  developers: any[];
}

/** What each level is good for; the city and the numbers make each page its own. */
const FIT: Record<Data['level']['slug'], { lead: string; good: string[] }> = {
  junior: { lead: 'Junior developers have up to two years of experience and have already been through a company\'s onboarding and at least one client project.', good: ['Well-scoped features, bug fixing and tests', 'Adding capacity to a team that already has a lead', 'Long-running maintenance at a lower cost'] },
  'mid-level': { lead: 'Mid-level developers have two to five years of experience and can own a feature from design to release with little supervision.', good: ['Owning features end to end', 'Joining an existing team in the first week', 'Projects of three to twelve months'] },
  senior: { lead: 'Senior developers have five or more years of experience and can lead a module, review code and set up architecture.', good: ['Leading a module or a small team', 'Architecture, code reviews and mentoring', 'Rescuing late or unstable projects'] },
};

const load = (level: string, city: string) => apiOrNull<Data>(`/api/public/landing/level/${encodeURIComponent(level)}/${encodeURIComponent(city)}`, { revalidate: 10 });

export async function generateMetadata({ params }: { params: Promise<{ slug: string; city: string }> }): Promise<Metadata> {
  const { slug, city } = await params;
  const d = await load(slug, city);
  if (!d) return { title: 'Not found' };
  const L = d.level.label;
  return pageMetadata({
    path: `/hire/level/${d.level.slug}/${d.city.slug}`,
    title: `Hire ${L} Developers in ${d.city.name}`,
    description: d.developerCount > 0
      ? clip(`${plural(d.developerCount, `${L.toLowerCase()} developer`)} (${d.level.years}) from IT companies in ${d.city.name} ${d.developerCount === 1 ? 'is' : 'are'} free now. See skills and monthly rates, shortlist free and interview this week.`, 168)
      : clip(`Hire ${L.toLowerCase()} developers (${d.level.years}) in ${d.city.name} from IT company benches. See who is free in other cities and interview within days.`, 168),
    noindex: !d.indexable,
  });
}

export default async function LevelCityPage({ params }: { params: Promise<{ slug: string; city: string }> }) {
  const { slug, city } = await params;
  const d = await load(slug, city);
  if (!d) notFound();
  const { level: L, city: C } = d;
  const lower = L.label.toLowerCase();
  const fit = FIT[L.slug];
  const bands = rateBands(d.developers);
  const hasRates = bands.some((b) => b.range);
  const otherLevels = (['junior', 'mid-level', 'senior'] as const).filter((l) => l !== L.slug);
  const levelCount = { junior: d.levels.junior, 'mid-level': d.levels.mid, senior: d.levels.senior };
  const top = d.skills.slice(0, 3).map((s) => s.name);

  const faq = [
    {
      q: `How many ${lower} developers are free in ${C.name}?`,
      a: d.developerCount > 0
        ? `${plural(d.developerCount, `${lower} developer is`, `${lower} developers are`)} listed by ${plural(d.companyCount, 'IT company', 'IT companies')} in ${C.name} right now, out of ${plural(d.cityDeveloperCount, 'developer')} in the city.`
        : `None right now. ${d.otherCities.length ? `${L.label} developers are free in ${d.otherCities.slice(0, 3).map((c) => c.name).join(', ')}, and most bench developers work remotely.` : 'Post a free requirement and companies will reach out.'}`,
    },
    {
      q: `What does "${lower}" mean here?`,
      a: `${L.label} means ${d.level.years} of total experience, as entered by the company that employs the developer. Each profile also shows years per skill.`,
    },
    {
      q: `Which skills do ${lower} developers in ${C.name} have?`,
      a: top.length ? `The most common are ${top.join(', ')}. The skills list on this page shows all of them with counts.` : 'Skills appear here as companies list developers at this level.',
    },
    {
      q: `Can a ${lower} developer from ${C.name} work remotely?`,
      a: 'Yes. Most bench developers work remotely, and many can also work from your office for part of the project. Agree the work mode with the company before the interview.',
    },
  ];

  return (
    <div className="h-page hp-page">
      <JsonLd data={faqLd(faq)} />
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: `${L.label} developers in ${C.name}`,
        serviceType: `Contract ${lower} software developers`,
        url: `${SITE_URL}/hire/level/${L.slug}/${C.slug}`,
        provider: { '@type': 'Organization', name: BRAND, url: SITE_URL },
        areaServed: { '@type': 'City', name: C.name, ...(C.state ? { containedInPlace: { '@type': 'State', name: C.state.name } } : {}) },
      }} />

      <section className="hp-hero">
        <div className="container pl-hero-grid">
          <div>
            <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: `${L.label} developers`, href: `/hire/level/${L.slug}` }, { label: `In ${C.name}` }]} />
            <p className="hp-eyebrow"><Icon name="briefcase" size={16} /> {L.label} · {d.level.years} · {C.name}</p>
            <h1>Hire <span>{lower}</span> developers in {C.name}</h1>
            <p className="hp-lede">
              {d.developerCount > 0
                ? `${plural(d.developerCount, `${lower} developer`)} from IT companies in ${C.name} ${d.developerCount === 1 ? 'is' : 'are'} between projects. ${fit.lead}`
                : `No ${lower} developer from ${C.name} is listed right now. ${fit.lead}`}
            </p>
            <div className="hp-hero-cta">
              {d.developers.length > 0 && <a href="#profiles" className="btn btn-copper">See {lower} profiles <Icon name="arrow" size={16} /></a>}
              <Link href="/post-requirement" className={`btn ${d.developers.length > 0 ? 'hp-btn-ghost' : 'btn-copper'}`}>Post a requirement</Link>
            </div>
          </div>
          <HeroStats items={[
            { label: `${L.label} developers`, value: d.developerCount },
            { label: 'Companies with them', value: d.companyCount },
            { label: 'Median experience', value: d.medianYears ?? '-', unit: d.medianYears ? 'yrs' : undefined },
            { label: `All developers in ${C.name}`, value: d.cityDeveloperCount },
          ]} />
        </div>
      </section>

      <section className="hp-sec hp-alt" id="profiles">
        <div className="container">
          <div className="hp-head-row">
            <div>
              <p className="hp-kicker">Available now</p>
              <h2>{L.label} developers in {C.name}</h2>
              <p className="hp-sub">Profiles with {d.level.years} of experience, added by approved IT companies based in {C.name}.</p>
            </div>
            <Link href={`/hire/level/${L.slug}`} className="btn btn-outline">{L.label} developers everywhere <Icon name="arrow" size={16} /></Link>
          </div>
          {d.developers.length === 0 ? (
            <p className="pl-empty">
              No {lower} developers from {C.name} are listed right now.{' '}
              {d.otherCities.length > 0 ? <>See {lower} developers in <Link href={`/hire/level/${L.slug}/${d.otherCities[0].slug}`}>{d.otherCities[0].name}</Link> or </> : null}
              <Link href="/post-requirement">post a free requirement</Link>.
            </p>
          ) : (
            <div className="h-devs">{d.developers.slice(0, 6).map((dev) => <HireCard key={dev.id} d={dev} />)}</div>
          )}
        </div>
      </section>

      {d.skills.length > 0 && (
        <section className="hp-sec">
          <div className="container">
            <p className="hp-kicker">Skills</p>
            <h2>Skills of {lower} developers in {C.name}</h2>
            <p className="hp-sub">Open a skill to see every {C.name} developer with it.</p>
            <SkillChips skills={d.skills} href={(s) => `/hire/${s}/${C.slug}`} />
          </div>
        </section>
      )}

      <section className="hp-sec hp-dark">
        <div className="container hp-rate-grid">
          <div>
            <p className="hp-kicker">Budget</p>
            <h2>What a {lower} developer in {C.name} costs a month</h2>
            {hasRates ? (
              <div className="hp-table-wrap">
                <table className="hp-table hp-table-dark">
                  <thead><tr><th scope="col">Experience</th><th scope="col">Range a month</th><th scope="col">Median a month</th></tr></thead>
                  <tbody>{bands.filter((b) => b.range).map((b) => <tr key={b.label}><th scope="row">{b.label}</th><td>{b.range}</td><td>{b.median}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <p className="hp-sub">Rates are shared by the company in the chat once you shortlist.</p>}
            <p className="hp-fine">From the rates companies set on the {C.name} profiles shown. For a quick estimate, try the <Link href="/solutions/rate-calculator">rate calculator</Link>.</p>
          </div>
          <div>
            <h2>All levels in {C.name}</h2>
            <p className="hp-sub">How the {plural(d.cityDeveloperCount, 'developer')} in {C.name} split by experience.</p>
            <LevelMix levels={d.levels} />
          </div>
        </div>
      </section>

      <section className="hp-sec">
        <div className="container hp-two">
          <div>
            <p className="hp-kicker">When to hire {lower}</p>
            <h2>What {lower} developers are good for</h2>
            <ul>{fit.good.map((g) => <li key={g}>{g}</li>)}</ul>
          </div>
          <div>
            <p className="hp-kicker">The city</p>
            <h2>{C.name} as a place to hire</h2>
            <p>{C.note}</p>
            <p><Link href={`/hire-developers-in/${C.slug}`}>All developers in {C.name}</Link></p>
          </div>
        </div>
      </section>

      {d.companies.length > 0 && (
        <section className="hp-sec hp-alt">
          <div className="container">
            <p className="hp-kicker">Companies</p>
            <h2>IT companies in {C.name} with {lower} developers</h2>
            <CompanyList companies={d.companies} />
          </div>
        </section>
      )}

      <section className="hp-sec">
        <div className="container">
          <h2 style={{ textAlign: 'center' }}>Questions about hiring {lower} developers in {C.name}</h2>
          <FaqList faq={faq} />
        </div>
      </section>

      <section className="hp-sec hp-end hp-alt">
        <div className="container">
          <h2>Other levels in {C.name}</h2>
          <div className="hp-more">
            {otherLevels.map((l) => <Link key={l} href={`/hire/level/${l}/${C.slug}`} className="hp-more-chip">{l === 'mid-level' ? 'Mid-level' : l.charAt(0).toUpperCase() + l.slice(1)} developers in {C.name} ({levelCount[l]})</Link>)}
          </div>
          {d.otherCities.length > 0 && (
            <>
              <h2>{L.label} developers in other cities</h2>
              <div className="hp-more">
                {d.otherCities.slice(0, 12).map((c) => <Link key={c.slug} href={`/hire/level/${L.slug}/${c.slug}`} className="hp-more-chip">{L.label} in {c.name} ({c.count})</Link>)}
              </div>
            </>
          )}
          <div className="hp-band">
            <div>
              <h2>Need a {lower} developer in {C.name}?</h2>
              <p>Post the role free. Companies with developers between projects send proposals, and you decide who to interview.</p>
            </div>
            <div className="hp-band-cta">
              <Link href="/post-requirement" className="btn hp-btn-dark">Post a requirement <Icon name="arrow" size={16} /></Link>
              <Link href="/search" className="btn hp-btn-light">Browse developers</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
