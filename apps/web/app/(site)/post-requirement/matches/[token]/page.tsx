import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiOrNull } from '@/lib/api';
import { privateMetadata } from '@/lib/seo';
import { Icon } from '@/components/ui';
import type { DevSummary } from '@/components/cards';
import { formatINR } from '@/lib/format';
import { DevRow } from '../../../search/results';
import '../../../search/search.css';
import '../../post-requirement.css';

export const metadata: Metadata = privateMetadata('Your matching developers');

interface Lead { title: string; name: string; companyName: string; skills: string[]; minYears: number; budgetPaise: number | null; budgetUnit: string; engagement: string; city: string | null; alerts: boolean }

/** Private page from the email link: the requirement and today's matching developers. */
export default async function LeadMatches({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const d = await apiOrNull<{ lead: Lead; total: number; developers: DevSummary[] }>(`/api/public/requirement-leads/${encodeURIComponent(token)}`);
  if (!d) notFound();
  const l = d.lead;
  return (
    <div className="prq">
      <section className="prq-hero">
        <div className="container">
          <span className="prq-eyebrow">Your requirement</span>
          <h1>{d.total ? `${d.total} developer${d.total === 1 ? '' : 's'} match` : 'No match yet'}</h1>
          <p className="lede">{l.title}{l.companyName ? ` for ${l.companyName}` : ''}. This page always shows today&apos;s matches.</p>
          <div className="prq-summary">
            {l.skills.map((s) => <span key={s}>{s}</span>)}
            <span>{l.minYears ? `${l.minYears}+ years` : 'Any experience'}</span>
            <span>{l.engagement === 'both' ? 'Full or part-time' : l.engagement === 'part-time' ? 'Part-time' : 'Full-time'}</span>
            {l.budgetPaise ? <span>Up to {formatINR(l.budgetPaise)}/mo</span> : null}
            {l.city ? <span>{l.city}</span> : null}
          </div>
        </div>
      </section>
      <section className="prq-matches">
        <div className="container">
          <div className="prq-alert-box">
            <p><b>{l.alerts ? 'Email alerts are on.' : 'Email alerts are off.'}</b> {l.alerts ? 'We email you when a new matching developer is listed.' : 'Post a new requirement to get alerts again.'}</p>
            <Link href="/signup/client" className="btn btn-primary">Create free account to shortlist <Icon name="arrow" size={16} /></Link>
          </div>
          {d.developers.length ? (
            <div className="fd-page"><div className="fd-list">{d.developers.map((dev, i) => <DevRow key={dev.id} d={dev} label={i < 2 ? 'Best fit' : undefined} />)}</div></div>
          ) : (
            <div className="prq-none"><strong>No listed developer matches yet.</strong><p>You will get an email as soon as one is listed.</p></div>
          )}
        </div>
      </section>
    </div>
  );
}
