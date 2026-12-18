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
import { BrandIcon } from '@/components/brand-icon';
import { CompanyList, FaqList, HeroStats, LevelMix, plural, type Levels, type PlaceCompany } from '@/components/place-blocks';
import '../../../home.css';
import '../../hire.css';
import '../../../hire-developers-in/places.css';

interface Data {
  skill: { name: string; slug: string; tagline: string; lookFor: string[] };
  place: { kind: 'city' | 'state'; slug: string; name: string; note: string; areas: string[]; work: string[]; state: { slug: string; name: string } | null };
  indexable: boolean;
  companies: PlaceCompany[];
  companyCount: number;
  placeCompanyCount: number;
  cities: { slug: string; name: string; count: number }[];
  developerCount: number;
  medianYears: number | null;
  levels: Levels;
  otherSkills: { name: string; slug: string; count: number }[];
  otherPlaces: { slug: string; name: string; count: number }[];
  developers: any[];
}

const load = (skill: string, city: string) => apiOrNull<Data>(`/api/public/landing/skill/${encodeURIComponent(skill)}/${encodeURIComponent(city)}`, { revalidate: 10 });

export async function generateMetadata({ params }: { params: Promise<{ skill: string; city: string }> }): Promise<Metadata> {
  const { skill, city } = await params;
  const d = await load(skill, city);
  if (!d) return { title: 'Not found' };
  const base = `Hire ${d.skill.name} Developers in ${d.place.name}`;
  const long = `${base} on Contract`;
  return pageMetadata({
    path: `/hire/${d.skill.slug}/${d.place.slug}`,
    title: long.length + BRAND.length + 3 <= 62 ? long : base,
    description: d.developerCount > 0
      ? clip(`${plural(d.developerCount, `${d.skill.name} developer`)} from IT companies in ${d.place.name} ${d.developerCount === 1 ? 'is' : 'are'} free to join now. Compare experience and monthly rates, shortlist free and interview this week.`, 168)
      : clip(`Hire ${d.skill.name} developers in ${d.place.name} from IT company benches. See who is free now in other ${d.place.kind === 'city' ? 'cities' : 'states'}, compare rates and interview within days.`, 168),
    noindex: !d.indexable,
  });
}

export default async function SkillCityPage({ params }: { params: Promise<{ skill: string; city: string }> }) {
  const { skill, city } = await params;
  const d = await load(skill, city);
  if (!d) notFound();
  const { skill: S, place: C } = d;
  const isCity = C.kind === 'city';
  const otherWord = isCity ? 'cities' : 'states';
  const bands = rateBands(d.developers);
  const hasRates = bands.some((b) => b.range);
  const postHref = `/post-requirement?skill=${encodeURIComponent(S.name)}`;
  const searchHref = `/search?q=${encodeURIComponent(`Hire ${S.name} developer`)}`;
  const others = d.otherSkills.filter((s) => s.slug !== S.slug).slice(0, 12);
  const minRate = bands.find((b) => b.range)?.range?.split(' to ')[0];

  const faq = [
    {
      q: `How many ${S.name} developers are available in ${C.name}?`,
      a: d.developerCount > 0
        ? `${plural(d.developerCount, `${S.name} developer is`, `${S.name} developers are`)} listed by ${plural(d.companyCount, 'IT company', 'IT companies')} in ${C.name} right now. The count changes as companies add developers or mark them hired.`
        : `None right now. ${d.otherPlaces.length ? `${S.name} developers are free in ${d.otherPlaces.slice(0, 3).map((c) => c.name).join(', ')}, and most bench developers work remotely.` : 'Post a free requirement and companies with matching developers will reach out.'}`,
    },
    {
      q: `How much does a ${S.name} developer in ${C.name} cost a month?`,
      a: hasRates
        ? `On the ${C.name} profiles shown here, companies ask from ${minRate} a month, depending on experience. The table on this page gives the range for each experience band; you agree the final rate with the company.`
        : `Rates are set by each company and shared in the chat once you shortlist. You agree the final monthly rate with the company directly.`,
    },
    {
      q: `How experienced are the ${S.name} developers in ${C.name}?`,
      a: d.medianYears
        ? `The median experience is ${d.medianYears} years: ${d.levels.junior} junior, ${d.levels.mid} mid-level and ${d.levels.senior} senior. Each profile shows years per skill and past projects.`
        : `Experience is shown on every profile, with years per skill and past projects.`,
    },
    {
      q: `Can a ${S.name} developer from ${C.name} work remotely?`,
      a: 'Yes. Most bench developers work remotely, and many can also come to your office for part of the project. Agree the work mode with the company before the interview.',
    },
    {
      q: `How fast can a ${S.name} developer start?`,
      a: 'Bench developers are already employed and between projects, so there is no notice period. Most start within a few days to two weeks.',
    },
  ];

  const crumbs = [
    { label: 'Home', href: '/' },
    { label: `Hire ${S.name} developers`, href: `/hire/${S.slug}` },
    ...(isCity && C.state ? [{ label: `In ${C.state.name}`, href: `/hire/${S.slug}/${C.state.slug}` }] : []),
    { label: `In ${C.name}` },
  ];

  return (
    <div className="h-page hp-page">
      <JsonLd data={faqLd(faq)} />
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: `${S.name} developers in ${C.name}`,
        serviceType: `Contract ${S.name} developers`,
        url: `${SITE_URL}/hire/${S.slug}/${C.slug}`,
        provider: { '@type': 'Organization', name: BRAND, url: SITE_URL },
        areaServed: isCity
          ? { '@type': 'City', name: C.name, ...(C.state ? { containedInPlace: { '@type': 'State', name: C.state.name } } : {}) }
          : { '@type': 'State', name: C.name, containedInPlace: { '@type': 'Country', name: 'India' } },
      }} />

      <section className="hp-hero">
        <div className="container pl-hero-grid">
          <div>
            <Breadcrumbs items={crumbs} />
            <p className="hp-eyebrow"><BrandIcon slug={S.slug} size={18} lazy={false} /> {S.name} · {C.state ? `${C.name}, ${C.state.name}` : isCity ? C.name : `${C.name}, India`}</p>
            <h1>Hire <span>{S.name}</span> developers in {C.name}</h1>
            <p className="hp-lede">
              {d.developerCount > 0
                ? `${plural(d.developerCount, `${S.name} developer`)} from IT companies in ${C.name} ${d.developerCount === 1 ? 'is' : 'are'} between projects. ${S.tagline}`
                : `No ${S.name} developer from ${C.name} is listed right now. ${S.tagline}`}
            </p>
            <div className="hp-hero-cta">
              {d.developers.length > 0 && <a href="#profiles" className="btn btn-copper">See {S.name} profiles <Icon name="arrow" size={16} /></a>}
              <Link href={postHref} className={`btn ${d.developers.length > 0 ? 'hp-btn-ghost' : 'btn-copper'}`}>Post a {S.name} requirement</Link>
            </div>
          </div>
          <HeroStats items={[
            { label: `${S.name} developers`, value: d.developerCount },
            { label: 'Companies with them', value: d.companyCount },
            { label: 'Median experience', value: d.medianYears ?? '-', unit: d.medianYears ? 'yrs' : undefined },
            { label: `All companies in ${C.name}`, value: d.placeCompanyCount },
          ]} />
        </div>
      </section>

      <section className="hp-sec hp-alt" id="profiles">
        <div className="container">
          <div className="hp-head-row">
            <div>
              <p className="hp-kicker">Available now</p>
              <h2>{S.name} developers in {C.name}</h2>
              <p className="hp-sub">Profiles added by approved IT companies {isCity ? 'based in' : 'across'} {C.name}. Sign up free to open a full profile and shortlist.</p>
            </div>
            <Link href={searchHref} className="btn btn-outline">All {S.name} developers <Icon name="arrow" size={16} /></Link>
          </div>
          {d.developers.length === 0 ? (
            <p className="pl-empty">
              No {S.name} developers from {C.name} are listed right now.{' '}
              {d.otherPlaces.length > 0 ? <>See {S.name} developers in <Link href={`/hire/${S.slug}/${d.otherPlaces[0].slug}`}>{d.otherPlaces[0].name}</Link> or </> : null}
              <Link href={postHref}>post a free requirement</Link>.
            </p>
          ) : (
            <div className="h-devs">{d.developers.slice(0, 6).map((dev) => <HireCard key={dev.id} d={dev} />)}</div>
          )}
        </div>
      </section>

      {d.developerCount > 0 && (
        <section className="hp-sec hp-dark">
          <div className="container hp-rate-grid">
            <div>
              <p className="hp-kicker">Budget</p>
              <h2>What a {S.name} developer in {C.name} costs a month</h2>
              <p className="hp-sub">Monthly rates set by the companies for the {C.name} profiles on this page. You agree the final rate with the company.</p>
              {hasRates ? (
                <div className="hp-table-wrap">
                  <table className="hp-table hp-table-dark">
                    <thead><tr><th scope="col">Experience</th><th scope="col">Range a month</th><th scope="col">Median a month</th></tr></thead>
                    <tbody>{bands.map((b) => <tr key={b.label}><th scope="row">{b.label}</th><td>{b.range ?? 'Ask the company'}</td><td>{b.median ?? '-'}</td></tr>)}</tbody>
                  </table>
                </div>
              ) : <p className="hp-sub">Rates are shared by the company in the chat once you shortlist.</p>}
              <p className="hp-fine">For a quick estimate, try the <Link href="/solutions/rate-calculator">rate calculator</Link>.</p>
            </div>
            <div>
              <h2>Experience mix</h2>
              <p className="hp-sub">{S.name} developers listed in {C.name} by years of experience.</p>
              <LevelMix levels={d.levels} />
            </div>
          </div>
        </section>
      )}

      <section className="hp-sec">
        <div className="container hp-two">
          <div>
            <p className="hp-kicker">{isCity ? 'The city' : 'The state'}</p>
            <h2>Hiring {S.name} talent in {C.name}</h2>
            <p>{C.note}</p>
            {C.areas.length > 0 && <p>Most IT companies here are around {C.areas.slice(0, 4).join(', ').replace(/, ([^,]*)$/, ' and $1')}. Bench developers can join your team remotely or on site.</p>}
          </div>
          <div>
            <p className="hp-kicker">Shortlisting</p>
            <h2>What to check on a {S.name} profile</h2>
            {S.lookFor.length > 0 ? (
              <ul>{S.lookFor.map((l) => <li key={l}>{l}</li>)}</ul>
            ) : <p>Check years with {S.name} specifically, the projects it was used on, and whether the developer worked in a team like yours.</p>}
            <p><Link href={`/hire/${S.slug}`}>Read the full {S.name} hiring guide</Link>.</p>
          </div>
        </div>
      </section>

      {!isCity && d.cities.length > 0 && (
        <section className="hp-sec">
          <div className="container">
            <p className="hp-kicker">By city</p>
            <h2>{S.name} developers by city in {C.name}</h2>
            <p className="hp-sub">Where the {plural(d.developerCount, `${S.name} developer`)} in {C.name} are based.</p>
            <div className="hp-more">
              {d.cities.map((c) => <Link key={c.slug} href={`/hire/${S.slug}/${c.slug}`} className="hp-more-chip">{S.name} in {c.name} ({c.count})</Link>)}
            </div>
          </div>
        </section>
      )}

      {d.companies.length > 0 && (
        <section className="hp-sec hp-alt">
          <div className="container">
            <p className="hp-kicker">Companies</p>
            <h2>IT companies in {C.name} with {S.name} developers</h2>
            <p className="hp-sub">Approved companies whose {S.name} developers are on this page.</p>
            <CompanyList companies={d.companies} />
          </div>
        </section>
      )}

      <section className="hp-sec">
        <div className="container">
          <h2 style={{ textAlign: 'center' }}>Questions about hiring {S.name} developers in {C.name}</h2>
          <FaqList faq={faq} />
        </div>
      </section>

      <section className="hp-sec hp-end hp-alt">
        <div className="container">
          {isCity && C.state && (
            <div className="hp-more">
              <Link href={`/hire/${S.slug}/${C.state.slug}`} className="hp-more-chip">{S.name} developers in {C.state.name}</Link>
            </div>
          )}
          {d.otherPlaces.length > 0 && (
            <>
              <h2>{S.name} developers in other {otherWord}</h2>
              <div className="hp-more">
                {d.otherPlaces.slice(0, 12).map((c) => <Link key={c.slug} href={`/hire/${S.slug}/${c.slug}`} className="hp-more-chip">{S.name} in {c.name} ({c.count})</Link>)}
              </div>
            </>
          )}
          {others.length > 0 && (
            <>
              <h2>Other skills in {C.name}</h2>
              <div className="hp-more">
                {others.map((s) => <Link key={s.slug} href={`/hire/${s.slug}/${C.slug}`} className="hp-more-chip">{s.name} in {C.name} ({s.count})</Link>)}
                <Link href={`/hire-developers-in/${C.slug}`} className="hp-more-chip hp-more-all">All developers in {C.name} <Icon name="arrow" size={14} /></Link>
              </div>
            </>
          )}
          <div className="hp-band">
            <div>
              <h2>Hire a {S.name} developer in {C.name}</h2>
              <p>Post the role free. Companies with {S.name} developers between projects apply, and you decide who to interview.</p>
            </div>
            <div className="hp-band-cta">
              <Link href={postHref} className="btn hp-btn-dark">Post a {S.name} requirement <Icon name="arrow" size={16} /></Link>
              <Link href={searchHref} className="btn hp-btn-light">Browse developers</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
