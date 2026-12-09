import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiOrNull, currentUser } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { DevCard } from '@/components/cards';
import { SearchBox } from '@/components/search-box';
import { Breadcrumbs, Icon, Illustration, JsonLd } from '@/components/ui';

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

export default async function SkillLandingPage({ params }: { params: Promise<{ skill: string }> }) {
  const { skill } = await params;
  const data = await load(skill);
  if (!data) notFound();
  const { landing: L, skill: s } = data;
  const user = await currentUser();

  return (
    <>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: L.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }} />
      {data.developers.length > 0 && <JsonLd data={{ '@context': 'https://schema.org', '@type': 'ItemList', name: L.title, numberOfItems: data.developers.length, itemListElement: data.developers.map((d: any, i: number) => ({ '@type': 'ListItem', position: i + 1, name: `${d.roleTitle} (${d.platformId ?? 'developer'})`, url: `${SITE_URL}/developers/${d.id}` })) }} />}
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL }, { '@type': 'ListItem', position: 2, name: 'Hire by technology', item: `${SITE_URL}/search` }, { '@type': 'ListItem', position: 3, name: L.title, item: `${SITE_URL}/hire/${skill}` }] }} />
      <section className="hero" style={{ paddingBottom: 32 }}>
        <div className="container split">
          <div>
            <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Find developers', href: '/search' }, { label: L.title }]} />
            <h1>{L.title}</h1>
            <p className="lede">{L.tagline}</p>
            <SearchBox placeholder={`Hire ${s.name} developer`} initial={`Hire ${s.name} developer`} compact />
            <ul className="trust">
              <li><Icon name="check" size={16} />{data.total} {s.name} developer{data.total === 1 ? '' : 's'} available now</li>
              <li><Icon name="check" size={16} />Search and chat are free for clients</li>
            </ul>
          </div>
          <div className="hire-art">
            <Illustration src="/images/hire-developer.svg" alt={`Hire ${s.name} developers`} priority />
            <img className="hire-art-icon" src={`/icons/tech/${s.slug}.svg`} alt="" width={72} height={72} />
          </div>
        </div>
      </section>

      <section className="section alt" style={{ paddingTop: 48 }}>
        <div className="container">
          <h2 style={{ fontSize: '1.6rem' }}>{s.name} developers available now</h2>
          {data.developers.length === 0 ? (
            <p className="muted">No {s.name} developers are listed at the moment. <Link href="/search">Try a related search</Link> or check back soon.</p>
          ) : (
            <div className="grid grid-3" style={{ marginTop: 18 }}>{data.developers.map((d) => <DevCard key={d.id} d={d} />)}</div>
          )}
          <div style={{ marginTop: 20, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href={`/search?q=${encodeURIComponent(`Hire ${s.name} developer`)}`} className="btn btn-primary">See all {s.name} developers <Icon name="arrow" size={16} /></Link>
            {!user && <Link href="/signup/client" className="btn btn-outline">Create a free client account</Link>}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container prose" style={{ maxWidth: 820 }}>
          {L.intro.map((p, i) => <p key={i} style={{ fontSize: '1.08rem' }}>{p}</p>)}
          {L.sections.map((sec) => (
            <div key={sec.heading}>
              <h2>{sec.heading}</h2>
              {sec.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
              {sec.bullets && <ul>{sec.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
            </div>
          ))}
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <h2 style={{ textAlign: 'center' }}>Questions about hiring {s.name} developers</h2>
          <div className="faq" style={{ marginTop: 24 }}>
            {L.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><div className="answer">{f.a}</div></details>)}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 40 }}>
        <div className="container">
          <h2 style={{ fontSize: '1.4rem' }}>Related skills</h2>
          <div className="chips">
            {data.related.map((r) => <Link key={r.slug} href={`/hire/${r.slug}`} className="chip">Hire {r.name} developers</Link>)}
            <Link href="/hire/level/senior" className="chip">Senior developers</Link>
            <Link href="/companies" className="chip">Browse companies</Link>
          </div>
        </div>
      </section>
    </>
  );
}
