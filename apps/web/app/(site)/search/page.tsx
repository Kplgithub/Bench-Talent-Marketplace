import type { Metadata } from 'next';
import { breadcrumbLd } from '@/lib/schema';
import Link from 'next/link';
import { api, currentUser, getSiteInfo } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { skillLinkLabel } from '@/lib/format';
import { Icon, JsonLd } from '@/components/ui';
import { RankedCompanies, RoleCards } from '@/components/home-v3';
import '../home.css';
import './search.css';
import { SearchResults } from './results';
import { BrandIcon } from '@/components/brand-icon';

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  const q = sp.q?.trim();
  // Any search or filter is a new URL with the same page: keep those out of the index, canonical stays /search.
  const filtered = Object.values(sp).some(Boolean);
  const meta = await pageMetadata({
    path: '/search',
    title: 'Find bench developers by skill or job description',
    description: 'Search available developers from approved IT companies. Filter by skill, experience and level, see a match score and chat with the company.',
    noindex: filtered,
  });
  return q ? { ...meta, title: `${q}: available bench developers` } : meta;
}

const FAQ: { q: string; a: string }[] = [{"q": "Do I need an account to search?", "a": "No. Anyone can search by skill or type a job description and see experience, skills and match scores. A free client account opens full profiles and chat."}, {"q": "Why can I not see the company name?", "a": "The company name and contact person appear after you shortlist a developer and the company approves your request. This keeps both sides free from unwanted calls."}, {"q": "How is the match score worked out?", "a": "It compares the skills, role and years of experience you asked for with each profile. The best fits come first, then the next best, then the rest."}, {"q": "What does it cost a client?", "a": "Searching, shortlisting, chatting and interviewing are free for clients. You agree the rate for the developer directly with the company."}, {"q": "How quickly can a developer start?", "a": "Bench developers are already employed and between projects, so most can start within a few days to two weeks. Confirm the date with the company in the chat."}, {"q": "Can I post a requirement instead of searching?", "a": "Yes. Post your requirement free and companies with matching developers send proposals. Your contact details stay hidden."}];

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = sp.q?.trim() ?? '';
  const level = sp.level as 'junior' | 'mid-level' | 'senior' | undefined;
  const skill = sp.skill;
  const user = await currentUser();
  const filters = { ...(level ? { level } : {}), ...(sp.budget ? { budget: sp.budget } : {}), ...(sp.available ? { available: sp.available } : {}), ...(sp.engagement ? { engagement: sp.engagement } : {}), ...(sp.verified === '1' ? { verified: '1' } : {}) };
  const [initial, site, home] = await Promise.all([
    sp.jd ? null : api(`/api/public/search?${new URLSearchParams({ q, limit: '20', ...(skill ? { skill } : {}), ...filters })}`),
    getSiteInfo().catch(() => null),
    api<any>('/api/public/home', { revalidate: 60 }).catch(() => null),
  ]);
  const techs = site?.landingSkills ?? [];
  const roles: { slug: string; title: string; body: string }[] = home?.content?.hireByRole?.roles ?? [];
  const levels: { slug: string; title: string; body: string }[] = home?.content?.hireByLevel?.levels ?? [];
  const top = [...(home?.topCompanies ?? [])].sort((a: any, b: any) => b.ratingAvg - a.ratingAvg || b.reviewCount - a.reviewCount).slice(0, 3);
  return (
    <div className="fd-page">
      <JsonLd data={breadcrumbLd([{ label: 'Find developers' }], '/search')} />
      <SearchResults initialQuery={q} initial={initial as any} jdMode={!!sp.jd} loggedIn={!!user} role={user?.role ?? null} initialFilters={filters} />

      {roles.length > 0 && (
        <section className="fd-sec fd-alt h-page">
          <div className="container">
            <p className="fd-kicker">Hire by role</p>
            <h2>Start from the kind of work you need done</h2>
            <p className="fd-sub">Each role opens a search with the right skills already filled in.</p>
            <RoleCards roles={roles} />
          </div>
        </section>
      )}

      {techs.length > 0 && (
        <section className="fd-sec">
          <div className="container">
            <p className="fd-kicker">Popular searches</p>
            <h2>Browse by technology</h2>
            <div className="fd-techs">
              {techs.map((t) => (
                <Link key={t.slug} href={`/hire/${t.slug}`} className="fd-tech">
                  <BrandIcon slug={t.slug} size={28} />
                  <span>{skillLinkLabel(t.name)}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {levels.length > 0 && (
        <section className="fd-sec fd-levels-sec">
          <div className="container">
            <p className="fd-kicker">Experience level</p>
            <h2>Pick the seniority you need</h2>
            <div className="fd-levels">
              {levels.map((l, i) => (
                <Link key={l.slug} href={`/hire/level/${l.slug}`} className={`fd-level fd-level-${i + 1}`}>
                  <span className="fd-level-bars" aria-hidden="true">{[0, 1, 2].map((b) => <i key={b} className={b <= i ? 'on' : ''} />)}</span>
                  <h3>{l.title}</h3>
                  <p>{l.body}</p>
                  <span className="fd-level-go">Browse {l.title.split(' ')[0].toLowerCase()} developers <Icon name="arrow" size={14} /></span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="fd-sec fd-why">
        <div className="container fd-why-grid">
          <div>
            <p className="fd-kicker">Why the bench</p>
            <h2>Why hire a developer from an IT company&apos;s bench</h2>
            <p className="fd-sub">A bench developer is already employed by an IT company and is between projects. That changes how fast and how safely you can hire.</p>
            <ul className="fd-why-list">
              <li><span><Icon name="clock" size={18} /></span><div><h3>Start in days</h3><p>No notice period to wait out. Most bench developers can join within a week.</p></div></li>
              <li><span><Icon name="shield" size={18} /></span><div><h3>Checked by their employer</h3><p>The company has hired them, verified their documents and seen their work on real projects.</p></div></li>
              <li><span><Icon name="users" size={18} /></span><div><h3>A team behind them</h3><p>Leads and colleagues at the company can step in when the work needs more hands.</p></div></li>
              <li><span><Icon name="check" size={18} /></span><div><h3>Replacement if it does not fit</h3><p>Most companies can offer another developer from the same bench with similar skills.</p></div></li>
            </ul>
          </div>
          <figure className="fd-why-media">
            <img src="/photos/programmer-screens-1200.webp" srcSet="/photos/programmer-screens-640.webp 640w, /photos/programmer-screens-1200.webp 1200w" sizes="(max-width: 900px) 100vw, 560px" alt="A developer working across several screens" width={1200} height={675} loading="lazy" />
            <figcaption><Icon name="lock" size={14} /> Company contact opens only after the company approves your request.</figcaption>
          </figure>
        </div>
      </section>

      <section className="fd-sec fd-how">
        <div className="container fd-how-grid">
          <img src="/photos/client-meeting-1200.webp" srcSet="/photos/client-meeting-640.webp 640w, /photos/client-meeting-1200.webp 1200w" sizes="(max-width: 900px) 100vw, 560px" alt="A client team talking about a new hire" width={1200} height={801} loading="lazy" />
          <div>
            <p className="fd-kicker">How hiring works</p>
            <h2>Three steps from search to start</h2>
            <ol className="fd-steps">
              <li><span>1</span><div><h3>Shortlist</h3><p>Shortlisting sends a request to the company that employs the developer. It is free for clients.</p></div></li>
              <li><span>2</span><div><h3>Company approves</h3><p>Once the company approves, you see its name and contact person and can chat in one thread.</p></div></li>
              <li><span>3</span><div><h3>Interview and hire</h3><p>Send an interview time with your meeting link. Agree the rate and start date with the company.</p></div></li>
            </ol>
          </div>
        </div>
      </section>

      {top.length > 0 && (
        <section className="fd-sec fd-alt h-page">
          <div className="container">
            <div className="fd-head-row">
              <div>
                <p className="fd-kicker">Top-rated companies</p>
                <h2>Companies clients rate highly</h2>
                <p className="fd-sub">Ranked by client reviews and how complete their profile is.</p>
              </div>
              <Link href="/companies" className="btn btn-outline">See all companies <Icon name="arrow" size={16} /></Link>
            </div>
            <RankedCompanies companies={top} />
          </div>
        </section>
      )}

      <section className="fd-sec">
        <div className="container">
          <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }} />
          <h2 style={{ textAlign: 'center' }}>Questions about finding developers</h2>
          <div className="faq" style={{ marginTop: 24 }}>
            {FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary><div className="answer">{f.a}</div></details>)}
          </div>
        </div>
      </section>

      <section className="fd-sec fd-end">
        <div className="container">
          <div className="fd-band">
            <div>
              <h2>Tell companies what you need</h2>
              <p>Post your requirement free. Companies with matching developers on the bench send proposals, and your contact details stay hidden.</p>
            </div>
            <Link href="/post-requirement" className="btn btn-copper">Post a requirement <Icon name="arrow" size={16} /></Link>
          </div>
        </div>
      </section>
    </div>
  );
}
