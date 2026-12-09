import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { clip, pageMetadata } from '@/lib/seo';
import { faqLd } from '@/lib/schema';
import { SOLUTIONS, solutionBySlug } from '@/lib/solutions';
import { Breadcrumbs, Icon, JsonLd } from '@/components/ui';

/** Search result descriptions, one per page (about 150 characters). */
const META: Record<string, string> = {
  'it-staff-augmentation': 'Add developers from approved IT companies to your own team for a project or a quarter. Search bench developers by skill, shortlist free and chat directly.',
  'it-staffing-services': 'Find IT staffing partners and their available bench developers in one place. Compare approved companies, their skills and reviews, then hire on contract.',
  'dedicated-developers': 'Hire a dedicated developer who works only on your product for a fixed period. Pick from bench developers at approved IT companies and interview in days.',
  'remote-developers': 'Hire remote developers from approved IT companies who can start soon. Search by skill or job description, see a match score and chat with the company.',
  'offshore-developers': 'Build an offshore team with developers employed by approved Indian IT companies. Search their bench by skill, shortlist free and hire on contract.',
  'developers-in-india': 'Hire experienced developers in India from the bench of approved IT companies. Search by skill or job description, compare profiles and chat directly.',
  'contract-staffing': 'Contract staffing for IT projects: hire developers for a fixed term with no permanent headcount, straight from the bench of approved IT companies.',
  'contract-to-hire': 'Work with a developer on contract first, then decide on a permanent role. Find bench developers at approved IT companies and agree terms with them.',
  'hire-on-c2c-us': 'Corp-to-corp (C2C) hiring for US teams: contract with approved IT companies for their bench developers, with the company as your vendor.',
};

export function generateStaticParams() { return SOLUTIONS.map((s) => ({ slug: s.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const s = solutionBySlug(slug);
  if (!s) return { title: 'Not found' };
  return pageMetadata({ path: `/solutions/${s.slug}`, title: s.title, description: META[s.slug] ?? clip(`${s.tagline} ${s.intro[0] ?? ''}`) });
}

export default async function SolutionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = solutionBySlug(slug);
  if (!s) notFound();
  return (
    <>
      <JsonLd data={faqLd(s.faq)} />
      <section className="hero" style={{ paddingBottom: 32 }}>
        <div className="container" style={{ maxWidth: 860 }}>
          <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Hire developers', href: '/search' }, { label: s.label }]} />
          <h1>{s.title}</h1>
          <p className="lede">{s.tagline}</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href={`/search?q=${encodeURIComponent(s.searchQuery)}`} className="btn btn-primary btn-lg">See available developers <Icon name="arrow" size={16} /></Link>
            <Link href="/signup/client" className="btn btn-outline btn-lg">Create a free client account</Link>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="container prose" style={{ maxWidth: 860 }}>
          {s.intro.map((p, i) => <p key={i} style={{ fontSize: '1.08rem' }}>{p}</p>)}
        </div>
      </section>
      <section className="section alt">
        <div className="container">
          <h2 style={{ textAlign: 'center' }}>Why teams choose this</h2>
          <div className="grid grid-4" style={{ marginTop: 24 }}>
            {s.points.map((p) => <div className="card" key={p.t}><h3 style={{ fontSize: '1.1rem' }}>{p.t}</h3><p className="muted" style={{ margin: 0 }}>{p.d}</p></div>)}
          </div>
        </div>
      </section>
      <section className="section">
        <div className="container prose" style={{ maxWidth: 860 }}>
          <h2>When it fits</h2>
          <ul>{s.fit.map((f) => <li key={f}>{f}</li>)}</ul>
          <h2>How it works here</h2>
          <ol>
            <li>Search by skill, role or upload a job description. Every developer gets a match score.</li>
            <li>Create a free client account, open full profiles and shortlist the ones you like.</li>
            <li>Shortlisting sends a request to the company. When it approves, you see the company and can chat, interview and send an offer.</li>
          </ol>
        </div>
      </section>
      <section className="section alt">
        <div className="container">
          <h2 style={{ textAlign: 'center' }}>Questions</h2>
          <div className="faq" style={{ marginTop: 24 }}>
            {s.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><div className="answer">{f.a}</div></details>)}
          </div>
        </div>
      </section>
      <section className="section" style={{ paddingTop: 40 }}>
        <div className="container">
          <h2 style={{ fontSize: '1.4rem' }}>More ways to hire</h2>
          <div className="chips">
            {SOLUTIONS.filter((x) => x.slug !== s.slug).map((x) => <Link key={x.slug} href={`/solutions/${x.slug}`} className="chip">{x.label}</Link>)}
            <Link href="/solutions/rate-calculator" className="chip">Rate calculator</Link>
          </div>
        </div>
      </section>
    </>
  );
}
