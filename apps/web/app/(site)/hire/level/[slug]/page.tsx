import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiOrNull, getSiteInfo } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { skillLinkLabel } from '@/lib/format';
import { faqLd } from '@/lib/schema';
import { DevCard } from '@/components/cards';
import { Breadcrumbs, Icon, JsonLd } from '@/components/ui';

const COPY: Record<string, { title: string; meta: string; intro: string[]; good: string[]; faq: { q: string; a: string }[] }> = {
  junior: {
    title: 'Hire Junior Developers',
    meta: 'Hire junior developers with up to two years of experience from the bench of approved IT companies. Good for well-scoped features, bug fixing and tests.',
    intro: [
      'Junior developers have up to two years of experience. On the bench of an IT company they have already been through the company\'s hiring, onboarding and at least one client project, which puts them ahead of a fresher you would recruit yourself.',
      'They are a sound choice for well-scoped work: building screens from a design, writing tests, fixing bugs, integrating APIs and maintaining existing features, with a senior reviewing their work.',
    ],
    good: ['Adding capacity to a team that already has a lead', 'Well-defined features, bug fixing and test writing', 'Keeping costs down on long-running maintenance work', 'Trying a company before engaging its senior people'],
    faq: [
      { q: 'How much supervision does a junior developer need?', a: 'Plan on a senior reviewing their work and setting direction. Most companies on the platform can also provide a lead alongside the junior developer if you need one.' },
      { q: 'Can I interview before deciding?', a: 'Yes. Once you have a client account you can schedule an interview from the chat with the company.' },
    ],
  },
  'mid-level': {
    title: 'Hire Mid-level Developers',
    meta: 'Hire mid-level developers with two to five years of experience from approved IT companies. They own features end to end and join your team quickly.',
    intro: [
      'Mid-level developers have two to five years of experience. They can own a feature from design to release, work with little supervision, and have usually shipped on two or more client projects.',
      'This is the most common level on the bench and the sweet spot for most product teams: experienced enough to be productive from the first week, without the cost of a senior engineer.',
    ],
    good: ['Owning features end to end', 'Joining an existing team quickly', 'Projects of three to twelve months', 'Working directly with your product or project manager'],
    faq: [
      { q: 'How quickly can a mid-level developer start?', a: 'Most can start within days to two weeks. Confirm the date with the company in the chat.' },
      { q: 'What do I see on a profile?', a: 'Years of experience, skills with years per skill, education, work history and projects. Sign in as a client to see the company and contact person.' },
    ],
  },
  senior: {
    title: 'Hire Senior Developers',
    meta: 'Hire senior developers with five or more years of experience from approved IT companies to lead modules, review code and set up architecture.',
    intro: [
      'Senior developers have five or more years of experience. They lead modules, review code, make architecture decisions and mentor other developers. Many have run teams on earlier client projects.',
      'A senior developer from the bench is a practical way to get strong technical leadership for a fixed period, for example to set up a new project properly or to rescue one that has slipped.',
    ],
    good: ['Setting up architecture, standards and CI for a new product', 'Leading a team of mid-level and junior developers', 'Complex integrations, performance and security work', 'Short, high-impact engagements'],
    faq: [
      { q: 'Do senior developers cost more on the platform?', a: 'Companies pay the same listing fee for every developer. Your commercial rate is agreed directly with the company and will reflect seniority.' },
      { q: 'Can a senior developer work part time?', a: 'That depends on the company. Ask in the chat; many companies offer part-time or advisory arrangements.' },
    ],
  },
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = COPY[slug];
  if (!c) return { title: 'Not found' };
  return pageMetadata({ path: `/hire/level/${slug}`, title: `${c.title} on Contract`, description: c.meta });
}

export default async function LevelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = COPY[slug];
  if (!c) notFound();
  const [data, info] = await Promise.all([apiOrNull<{ level: any; total: number; developers: any[]; cities?: { slug: string; name: string; count: number }[] }>(`/api/public/landing/level/${slug}`, { revalidate: 60 }), getSiteInfo()]);
  if (!data) notFound();
  return (
    <>
      <JsonLd data={faqLd(c.faq)} />
      <section className="hero" style={{ paddingBottom: 32 }}>
        <div className="container" style={{ maxWidth: 860 }}>
          <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Find developers', href: '/search' }, { label: c.title }]} />
          <h1>{c.title}</h1>
          <p className="lede">{c.intro[0]}</p>
          <p className="muted">{c.intro[1]}</p>
          <ul className="trust"><li><Icon name="check" size={16} />{data.total} {data.level.label.toLowerCase()} developer{data.total === 1 ? '' : 's'} available now</li></ul>
        </div>
      </section>
      <section className="section alt" style={{ paddingTop: 48 }}>
        <div className="container">
          <h2 style={{ fontSize: '1.6rem' }}>Available {data.level.label.toLowerCase()} developers</h2>
          {data.developers.length === 0 ? <p className="muted">None listed right now. <Link href="/search">Try a search</Link>.</p> : <div className="grid grid-3" style={{ marginTop: 18 }}>{data.developers.map((d) => <DevCard key={d.id} d={d} />)}</div>}
          <div style={{ marginTop: 20 }}><Link href={`/search?level=${slug}`} className="btn btn-primary">See all <Icon name="arrow" size={16} /></Link></div>
        </div>
      </section>
      <section className="section">
        <div className="container prose" style={{ maxWidth: 820 }}>
          <h2>Where {data.level.label.toLowerCase()} developers fit best</h2>
          <ul>{c.good.map((g) => <li key={g}>{g}</li>)}</ul>
          <h2>Questions</h2>
          <div className="faq" style={{ margin: 0 }}>{c.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><div className="answer">{f.a}</div></details>)}</div>
          {(data.cities?.length ?? 0) > 0 && (
            <>
              <h2>{data.level.label} developers by city</h2>
              <div className="chips">{data.cities!.map((x) => <Link key={x.slug} href={`/hire/level/${slug}/${x.slug}`} className="chip">{data.level.label} developers in {x.name} ({x.count})</Link>)}</div>
            </>
          )}
          <h2>Hire by technology</h2>
          <div className="chips">{info.landingSkills.map((s) => <Link key={s.slug} href={`/hire/${s.slug}`} className="chip">{skillLinkLabel(s.name)}</Link>)}</div>
        </div>
      </section>
    </>
  );
}
