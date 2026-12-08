import type { Metadata } from 'next';
import Link from 'next/link';
import { api, seoFor } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { Icon, Illustration, SectionHead } from '@/components/ui';

export async function generateMetadata(): Promise<Metadata> {
  const seo = await seoFor('/how-it-works');
  return { title: seo?.title || 'How it works', description: seo?.description || 'How clients find and hire bench developers, and how IT companies list them.', alternates: { canonical: `${SITE_URL}/how-it-works` } };
}

export default async function HowItWorksPage() {
  const home = await api<any>('/api/public/content/home', { revalidate: 120 });
  return (
    <>
      <section className="hero" style={{ paddingBottom: 24 }}>
        <div className="container" style={{ maxWidth: 760 }}>
          <h1>How it works</h1>
          <p className="lede">A bench developer is a full-time employee of an IT company who is between projects. Companies list them here; clients find them, talk to the company and hire. Here is each side, step by step.</p>
        </div>
      </section>
      <section className="section alt">
        <div className="container">
          <SectionHead eyebrow="For clients" title={home.howHiring.title} text={home.howHiring.subtitle} />
          <div className="steps">{home.howHiring.steps.map((s: any) => <div className="step" key={s.title}><h3>{s.title}</h3><p>{s.body}</p></div>)}</div>
          <div style={{ marginTop: 22 }}><Link href="/search" className="btn btn-primary">Start a search <Icon name="arrow" size={16} /></Link></div>
        </div>
      </section>
      <section className="section">
        <div className="container split">
          <Illustration src="/images/match-score.svg" alt="A job description being matched to a developer profile with a score out of 100" />
          <div>
            <SectionHead title="How the match score works" text="Every developer in a result gets a score out of 100. It is built from three parts." />
            <div className="grid" style={{ gap: 14 }}>
              <div className="feature"><span className="num">1</span><div><h4>Skills covered (60%)</h4><p>How many of the skills in your query or JD the developer has, and whether their years in each skill reach what you asked for.</p></div></div>
              <div className="feature"><span className="num">2</span><div><h4>Role fit (20%)</h4><p>How close the developer's role is to the one you need, for example front end against front end.</p></div></div>
              <div className="feature"><span className="num">3</span><div><h4>Experience fit (20%)</h4><p>Whether total experience meets the years you asked for.</p></div></div>
            </div>
            <p className="small muted" style={{ marginTop: 14 }}>Among similar scores, developers from stronger companies come first: profile completeness, review rating, number of reviews and complete developer profiles all count.</p>
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="container">
          <SectionHead eyebrow="For IT companies" title={home.companyOnboard.title} />
          <div className="steps">{home.companyOnboard.steps.map((s: any) => <div className="step" key={s.title}><h3>{s.title}</h3><p>{s.body}</p></div>)}</div>
          <div style={{ marginTop: 22, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/signup/company" className="btn btn-copper">List your bench</Link>
            <Link href="/pricing" className="btn btn-outline">See pricing</Link>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <SectionHead title={home.privacy.title} />
          <div className="grid grid-3">
            {home.privacy.points.map((p: any, i: number) => <div className="point" key={p.title}><span className="icon"><Icon name={(['lock', 'shield', 'star'] as const)[i % 3]} /></span><h3>{p.title}</h3><p>{p.body}</p></div>)}
          </div>
        </div>
      </section>
    </>
  );
}
