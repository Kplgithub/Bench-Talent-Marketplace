import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiOrNull } from '@/lib/api';
import { BRAND, SITE_URL } from '@/lib/brand';
import { clip, pageMetadata } from '@/lib/seo';
import { faqLd } from '@/lib/schema';
import { HireCard } from '@/components/home-v3';
import { Breadcrumbs, Icon, JsonLd } from '@/components/ui';
import { CityCards, CompanyList, FaqList, HeroStats, LevelMix, plural, SkillChips, type Levels, type PlaceCompany } from '@/components/place-blocks';
import '../../home.css';
import '../../hire/hire.css';
import '../places.css';

interface PlaceData {
  place: { kind: 'city' | 'state'; slug: string; name: string; note: string; areas: string[]; work: string[]; aliases: string[]; state: { slug: string; name: string } | null; cityCount?: number };
  indexable: boolean;
  companies: PlaceCompany[];
  companyCount: number;
  developerCount: number;
  medianYears: number | null;
  levels: Levels;
  skills: { name: string; slug: string; count: number }[];
  cities: { slug: string; name: string; companies: number; developers: number }[];
  developers: any[];
}

const load = (slug: string) => apiOrNull<PlaceData>(`/api/public/landing/place/${encodeURIComponent(slug)}`, { revalidate: 10 });

function description(d: PlaceData) {
  const n = d.place.name;
  if (d.developerCount > 0) {
    return clip(`Hire developers in ${n}: ${plural(d.developerCount, 'developer')} from ${plural(d.companyCount, 'approved IT company', 'approved IT companies')} are between projects. See skills, experience and rates, and interview this week.`, 168);
  }
  return clip(`Hire developers in ${n} from the bench of approved IT companies. See which skills are listed, compare experience and rates, and interview within days.`, 168);
}

export async function generateMetadata({ params }: { params: Promise<{ place: string }> }): Promise<Metadata> {
  const { place } = await params;
  const d = await load(place);
  if (!d) return { title: 'Not found' };
  return pageMetadata({
    path: `/hire-developers-in/${d.place.slug}`,
    title: `Hire Developers in ${d.place.name} on Contract`,
    description: description(d),
    noindex: !d.indexable,
  });
}

function faqFor(d: PlaceData) {
  const n = d.place.name;
  const top = d.skills.slice(0, 3).map((s) => s.name);
  const faq = [
    {
      q: `How many developers are available in ${n} right now?`,
      a: d.developerCount > 0
        ? `${plural(d.developerCount, 'developer is', 'developers are')} listed as between projects by ${plural(d.companyCount, 'approved IT company', 'approved IT companies')} in ${n}. The number changes as companies add developers or mark them hired.`
        : `No developers from ${n} are listed at the moment. Companies are approved every week, and you can post a free requirement so companies with matching developers reach out.`,
    },
    {
      q: `Which skills can I hire in ${n}?`,
      a: top.length
        ? `The most listed skills in ${n} today are ${top.join(', ')}. The full list on this page shows every skill with at least one developer free right now.`
        : `Skills appear here as companies in ${n} list developers. Meanwhile you can search every city from Find developers.`,
    },
    {
      q: `Do developers from ${n} have to work from my office?`,
      a: 'No. Most bench developers can work remotely, and many can also work from your office for part or all of the project. Agree the work mode with the company in the chat before the interview.',
    },
    {
      q: 'How quickly can a bench developer start?',
      a: 'Bench developers are already employed and between projects, so there is no notice period. Most can start within a few days to two weeks; confirm the date with the company.',
    },
    {
      q: 'What does it cost to search and shortlist?',
      a: 'Searching, shortlisting and chatting are free for clients. Any fee at the time of hiring is shown to you before you confirm, and you agree the developer\'s monthly rate directly with the company.',
    },
  ];
  if (d.place.kind === 'state') {
    faq.splice(2, 0, {
      q: `Which cities in ${n} have IT companies listed?`,
      a: d.cities.filter((c) => c.companies > 0).length
        ? `Companies are listed in ${d.cities.filter((c) => c.companies > 0).map((c) => c.name).join(', ')}. Each city has its own page with the developers available there.`
        : `No city in ${n} has a listed company yet. The city pages fill in as companies are approved.`,
    });
  }
  return faq;
}

export default async function PlacePage({ params }: { params: Promise<{ place: string }> }) {
  const { place: slug } = await params;
  const d = await load(slug);
  if (!d) notFound();
  const P = d.place;
  const isCity = P.kind === 'city';
  const crumbs = [
    { label: 'Home', href: '/' },
    { label: 'Locations', href: '/locations' },
    ...(isCity && P.state ? [{ label: P.state.name, href: `/hire-developers-in/${P.state.slug}` }] : []),
    { label: P.name },
  ];
  const faq = faqFor(d);
  const skillHref = (s: string) => `/hire/${s}/${P.slug}`;
  const postHref = '/post-requirement';
  const searchHref = '/search';
  const withCompanies = d.cities.filter((c) => c.companies > 0);

  return (
    <div className="h-page hp-page">
      <JsonLd data={faqLd(faq)} />
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: `Contract developers in ${P.name}`,
        serviceType: 'Contract software developers from IT company benches',
        url: `${SITE_URL}/hire-developers-in/${P.slug}`,
        provider: { '@type': 'Organization', name: BRAND, url: SITE_URL },
        areaServed: isCity
          ? { '@type': 'City', name: P.name, ...(P.state ? { containedInPlace: { '@type': 'State', name: P.state.name } } : {}) }
          : { '@type': 'State', name: P.name, containedInPlace: { '@type': 'Country', name: 'India' } },
      }} />
      {d.companies.length > 0 && (
        <JsonLd data={{ '@context': 'https://schema.org', '@type': 'ItemList', name: `IT companies in ${P.name}`, numberOfItems: d.companies.length, itemListElement: d.companies.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, url: `${SITE_URL}/companies/${c.slug}` })) }} />
      )}

      {/* Hero with live numbers */}
      <section className="hp-hero">
        <div className="container pl-hero-grid">
          <div>
            <Breadcrumbs items={crumbs} />
            <p className="hp-eyebrow"><Icon name="pin" size={16} /> {isCity ? (P.state ? `${P.name}, ${P.state.name}` : P.name) : `${P.name}, India`}</p>
            <h1>Hire developers in <span>{P.name}</span></h1>
            <p className="hp-lede">
              {d.developerCount > 0
                ? `${plural(d.developerCount, 'developer')} from IT companies in ${P.name} ${d.developerCount === 1 ? 'is' : 'are'} between projects and free to join. Interview this week and start without a notice period.`
                : `IT companies in ${P.name} list their developers here when a project ends. Post your requirement free and companies with matching developers will reach out.`}
            </p>
            <div className="hp-hero-cta">
              {d.developers.length > 0 && <a href="#profiles" className="btn btn-copper">See developers in {P.name} <Icon name="arrow" size={16} /></a>}
              <Link href={postHref} className={`btn ${d.developers.length > 0 ? 'hp-btn-ghost' : 'btn-copper'}`}>Post a requirement</Link>
            </div>
            {P.areas.length > 0 && (
              <ul className="pl-areas" aria-label={`Tech areas in ${P.name}`}>{P.areas.map((a) => <li key={a}>{a}</li>)}</ul>
            )}
          </div>
          <HeroStats items={[
            { label: 'Developers free now', value: d.developerCount },
            { label: 'IT companies', value: d.companyCount },
            { label: 'Skills listed', value: d.skills.length },
            { label: 'Median experience', value: d.medianYears ?? '-', unit: d.medianYears ? 'yrs' : undefined },
          ]} />
        </div>
      </section>

      {/* Developers */}
      <section className="hp-sec hp-alt" id="profiles">
        <div className="container">
          <div className="hp-head-row">
            <div>
              <p className="hp-kicker">Available now</p>
              <h2>Developers in {P.name} you can interview this week</h2>
              <p className="hp-sub">Profiles added by approved IT companies {isCity ? 'based in' : 'across'} {P.name}. Sign up free to open a full profile; the company name opens after it approves your request.</p>
            </div>
            {d.developers.length > 0 && <Link href={searchHref} className="btn btn-outline">Search all developers <Icon name="arrow" size={16} /></Link>}
          </div>
          {d.developers.length === 0 ? (
            <p className="pl-empty">No developers from {P.name} are listed right now. <Link href={postHref}>Post a free requirement</Link> or <Link href={searchHref}>search every city</Link>; most bench developers work remotely.</p>
          ) : (
            <div className="h-devs">{d.developers.map((dev) => <HireCard key={dev.id} d={dev} />)}</div>
          )}
        </div>
      </section>

      {/* Skills */}
      {d.skills.length > 0 && (
        <section className="hp-sec">
          <div className="container">
            <p className="hp-kicker">By technology</p>
            <h2>Skills you can hire in {P.name}</h2>
            <p className="hp-sub">Every skill with at least one developer free right now, with how many are listed. Open a skill to see only {P.name} developers with it.</p>
            <SkillChips skills={d.skills} href={skillHref} />
          </div>
        </section>
      )}

      {/* About the place + experience mix */}
      <section className="hp-sec hp-alt">
        <div className="container hp-two">
          <div>
            <p className="hp-kicker">{isCity ? 'The city' : 'The state'}</p>
            <h2>{P.name} as a place to hire developers</h2>
            <p>{P.note}</p>
            {P.work.length > 0 && <p>Developers on the bench here often come from projects in {P.work.map((w) => w.charAt(0).toLowerCase() + w.slice(1)).join(', ').replace(/, ([^,]*)$/, ' and $1')}.</p>}
            {!isCity && P.cityCount ? <p>This page counts companies in {plural(P.cityCount, 'city', 'cities')} of {P.name}, plus companies that only name the state in their address.</p> : null}
          </div>
          <div>
            <p className="hp-kicker">Experience</p>
            <h2>Experience of developers in {P.name}</h2>
            {d.developerCount > 0 ? (
              <>
                <p>How the {plural(d.developerCount, 'developer')} listed in {P.name} split by years of experience{d.medianYears ? `; the median is ${d.medianYears} years` : ''}.</p>
                <LevelMix levels={d.levels} />
                {isCity ? (
                  <p className="pl-note">See <Link href={`/hire/level/junior/${P.slug}`}>junior</Link>, <Link href={`/hire/level/mid-level/${P.slug}`}>mid-level</Link> or <Link href={`/hire/level/senior/${P.slug}`}>senior</Link> developers in {P.name}.</p>
                ) : (
                  <p className="pl-note">Looking for a level? See <Link href="/hire/level/junior">junior</Link>, <Link href="/hire/level/mid-level">mid-level</Link> or <Link href="/hire/level/senior">senior</Link> developers in every city.</p>
                )}
              </>
            ) : <p>The experience mix appears once companies in {P.name} list developers.</p>}
          </div>
        </div>
      </section>

      {/* Companies */}
      {d.companies.length > 0 && (
        <section className="hp-sec">
          <div className="container">
            <p className="hp-kicker">Who lists here</p>
            <h2>IT companies in {P.name} with a bench</h2>
            <p className="hp-sub">Approved companies {isCity ? 'based in' : 'in'} {P.name}. Each company profile shows its reviews; developer profiles stay behind login.</p>
            <CompanyList companies={d.companies} />
            {d.companyCount > d.companies.length && <p className="pl-note">And {plural(d.companyCount - d.companies.length, 'more company', 'more companies')}. <Link href="/companies">See all companies</Link>.</p>}
          </div>
        </section>
      )}

      {/* Cities */}
      {d.cities.length > 0 && (
        <section className="hp-sec hp-alt">
          <div className="container">
            <p className="hp-kicker">{isCity ? 'Nearby' : 'Cities'}</p>
            <h2>{isCity ? `More cities in ${P.state?.name}` : `Hire developers by city in ${P.name}`}</h2>
            <p className="hp-sub">{withCompanies.length ? 'Cities with approved companies link to their own page.' : 'These city pages open as companies are approved.'}</p>
            <CityCards cities={d.cities} />
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="hp-sec">
        <div className="container">
          <h2 style={{ textAlign: 'center' }}>Questions about hiring developers in {P.name}</h2>
          <FaqList faq={faq} />
        </div>
      </section>

      {/* CTA */}
      <section className="hp-sec hp-end hp-alt">
        <div className="container">
          <h2>More ways to hire</h2>
          <div className="hp-more">
            <Link href="/locations" className="hp-more-chip">All cities and states</Link>
            {isCity && P.state && <Link href={`/hire-developers-in/${P.state.slug}`} className="hp-more-chip">Developers in {P.state.name}</Link>}
            <Link href="/search" className="hp-more-chip hp-more-all">Find developers <Icon name="arrow" size={14} /></Link>
          </div>
          <div className="hp-band">
            <div>
              <h2>Need a developer from {P.name}?</h2>
              <p>Post the role free. Companies with developers between projects send proposals, and you decide who to interview.</p>
            </div>
            <div className="hp-band-cta">
              <Link href={postHref} className="btn hp-btn-dark">Post a requirement <Icon name="arrow" size={16} /></Link>
              <Link href={searchHref} className="btn hp-btn-light">Browse developers</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
