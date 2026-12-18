import type { Metadata } from 'next';
import Link from 'next/link';
import { CITIES, STATES } from '@benchhire/shared';
import { apiOrNull } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs, Icon } from '@/components/ui';
import { CityCards, HeroStats, plural } from '@/components/place-blocks';
import '../home.css';
import '../hire/hire.css';
import '../hire-developers-in/places.css';

interface Directory {
  states: { slug: string; name: string; companies: number; developers: number }[];
  cities: { slug: string; name: string; state: string | null; companies: number; developers: number }[];
}

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: '/locations',
    title: 'Hire Developers by City and State in India',
    description: 'Find bench developers by city and state: Bengaluru, Hyderabad, Pune, Chennai, Delhi NCR and more. See how many developers each city has free right now.',
  });
}

export default async function LocationsPage() {
  const dir = (await apiOrNull<Directory>('/api/public/places', { revalidate: 300 })) ?? { states: [], cities: [] };
  const cityCount = new Map(dir.cities.map((c) => [c.slug, c]));
  const stateCount = new Map(dir.states.map((s) => [s.slug, s]));
  const cardsFor = (slugs: string[]) => slugs.map((s) => cityCount.get(s) ?? { slug: s, name: CITIES.find((c) => c.slug === s)!.name, companies: 0, developers: 0 });
  const liveCities = dir.cities.filter((c) => c.companies > 0).length;
  const totalDevs = dir.cities.reduce((n, c) => n + c.developers, 0);
  const territories = CITIES.filter((c) => !c.state);
  const states = [...STATES].sort((a, b) => (stateCount.get(b.slug)?.developers ?? 0) - (stateCount.get(a.slug)?.developers ?? 0) || a.name.localeCompare(b.name));

  return (
    <div className="h-page hp-page">
      <section className="hp-hero">
        <div className="container pl-hero-grid">
          <div>
            <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Locations' }]} />
            <p className="hp-eyebrow"><Icon name="pin" size={16} /> {plural(CITIES.length, 'city', 'cities')} · {plural(STATES.length, 'state')}</p>
            <h1>Hire developers by <span>city and state</span></h1>
            <p className="hp-lede">Every developer here is employed by an approved IT company and is between projects. Pick a city to see who is free there, or hire remotely from anywhere.</p>
            <div className="hp-hero-cta">
              <Link href="/search" className="btn btn-copper">Find developers <Icon name="arrow" size={16} /></Link>
              <Link href="/post-requirement" className="btn hp-btn-ghost">Post a requirement</Link>
            </div>
          </div>
          <HeroStats items={[
            { label: 'Cities with companies', value: liveCities },
            { label: 'Developers in these cities', value: totalDevs },
          ]} />
        </div>
      </section>

      <section className="hp-sec">
        <div className="container pl-states">
          {states.map((s) => {
            const n = stateCount.get(s.slug);
            const cities = CITIES.filter((c) => c.state === s.slug).map((c) => c.slug);
            return (
              <div key={s.slug} className="pl-state">
                <h2>{n && n.companies > 0 ? <Link href={`/hire-developers-in/${s.slug}`}>Developers in {s.name}</Link> : `Developers in ${s.name}`}</h2>
                <p>{n && n.developers > 0 ? `${plural(n.developers, 'developer')} from ${plural(n.companies, 'company', 'companies')} free now.` : 'No companies listed yet.'} {s.note}</p>
                <CityCards cities={cardsFor(cities)} />
              </div>
            );
          })}
          <div className="pl-state">
            <h2>Union territories</h2>
            <p>Delhi and Chandigarh, the centres of the NCR and Tricity regions.</p>
            <CityCards cities={cardsFor(territories.map((c) => c.slug))} />
          </div>
        </div>
      </section>
    </div>
  );
}
