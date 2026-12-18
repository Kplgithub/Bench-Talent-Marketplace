import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { api, currentUser } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs, Icon } from '@/components/ui';
import { LeadForm } from './form';
import '../search/search.css';
import './post-requirement.css';

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: '/post-requirement',
    title: 'Post a requirement: see matching bench developers in a minute',
    description: 'Tell us the skills, experience and budget you need. See matching bench developers straight away and get an email when a new one is listed. No account needed.',
    noindex: true,
  });
}

/**
 * "Post a requirement". Visitors fill a one-minute form and see matching developers at once.
 * Signed-in clients keep the full requirement form in their account (companies send proposals there).
 */
export default async function PostRequirement({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  if (user?.role === 'client') {
    const qs = new URLSearchParams();
    for (const k of ['skill', 'years', 'engagement']) if (sp[k]) qs.set(k, String(sp[k]).slice(0, 60));
    redirect(`/client/requirements/new${qs.size ? `?${qs}` : ''}`);
  }
  const skills = await api<{ name: string }[]>('/api/public/skills', { revalidate: 300 }).catch(() => []);
  const years = Number(sp.years);
  const initial = {
    skills: sp.skill ? [String(sp.skill).slice(0, 60)] : [],
    minYears: Number.isFinite(years) && years > 0 ? Math.min(10, Math.round(years)) : 0,
    engagement: ['full-time', 'part-time', 'both'].includes(sp.engagement ?? '') ? sp.engagement! : 'full-time',
  };
  return (
    <div className="prq">
      <section className="prq-hero">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Post a requirement' }]} schema={false} />
          <div className="prq-grid">
            <div className="prq-intro">
              <span className="prq-eyebrow">Post a requirement</span>
              <h1>Tell us which developer you need. See matches in a minute.</h1>
              <p className="lede">Pick the skills, experience and budget. Matching bench developers show up right away, and we email you when a new one is listed.</p>
              <ul className="prq-points">
                <li><Icon name="bolt" size={18} /><span><b>Matches straight away</b>Developers from verified IT companies, ranked by fit.</span></li>
                <li><Icon name="mail" size={18} /><span><b>Email alerts</b>New matching developer listed? You hear first.</span></li>
                <li><Icon name="lock" size={18} /><span><b>Your details stay private</b>Companies never see your email.</span></li>
              </ul>
            </div>
            <div className="prq-card">
              <LeadForm skillNames={skills.map((s) => s.name)} initial={initial} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
