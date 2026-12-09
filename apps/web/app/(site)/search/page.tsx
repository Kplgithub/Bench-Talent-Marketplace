import type { Metadata } from 'next';
import Link from 'next/link';
import { api, currentUser, getSiteInfo, seoFor } from '@/lib/api';
import { Icon } from '@/components/ui';
import './search.css';
import { SITE_URL } from '@/lib/brand';
import { SearchResults } from './results';

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  const seo = await seoFor('/search');
  const q = sp.q?.trim();
  return {
    title: q ? `${q}: available bench developers` : seo?.title || 'Find bench developers by skill or job description',
    description: seo?.description || 'Search developers on the bench of approved IT companies. See experience, skills and match score, then chat with the company.',
    alternates: { canonical: `${SITE_URL}/search` },
    robots: q || sp.jd ? { index: false, follow: true } : seo?.noindex ? { index: false } : undefined,
  };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = sp.q?.trim() ?? '';
  const level = sp.level as 'junior' | 'mid-level' | 'senior' | undefined;
  const skill = sp.skill;
  const user = await currentUser();
  const filters = { ...(level ? { level } : {}), ...(sp.budget ? { budget: sp.budget } : {}), ...(sp.available ? { available: sp.available } : {}), ...(sp.engagement ? { engagement: sp.engagement } : {}) };
  const [initial, site] = await Promise.all([
    sp.jd ? null : api(`/api/public/search?${new URLSearchParams({ q, limit: '20', ...(skill ? { skill } : {}), ...filters })}`),
    getSiteInfo().catch(() => null),
  ]);
  const techs = site?.landingSkills ?? [];
  return (
    <div className="fd-page">
      <SearchResults initialQuery={q} initial={initial as any} jdMode={!!sp.jd} loggedIn={!!user} role={user?.role ?? null} initialFilters={filters} />

      {techs.length > 0 && (
        <section className="fd-sec">
          <div className="container">
            <p className="fd-kicker">Popular searches</p>
            <h2>Browse by technology</h2>
            <div className="fd-techs">
              {techs.map((t) => (
                <Link key={t.slug} href={`/hire/${t.slug}`} className="fd-tech">
                  <img src={`/icons/brand/${t.slug}.svg`} alt="" width={28} height={28} loading="lazy" />
                  <span>{t.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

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
