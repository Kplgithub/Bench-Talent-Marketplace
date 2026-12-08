import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, api, currentUser } from '@/lib/api';
import { formatExperience, formatINR, levelLabel } from '@/lib/format';
import { availabilityText } from '@/components/cards';
import { Breadcrumbs, Icon, Match, Stars } from '@/components/ui';
import { ProfileActions } from './actions';

export const metadata: Metadata = { title: 'Developer profile', robots: { index: false, follow: false } };

export default async function DeveloperPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  let data: any = null;
  try {
    data = await api(`/api/client/developers/${id}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) data = null;
    else if (e instanceof ApiError && (e.status === 404 || e.status === 403)) notFound();
    else throw e;
  }

  if (!data) {
    return (
      <div className="container" style={{ padding: '48px 20px' }}>
        <div className="card auth-card" style={{ textAlign: 'center', marginTop: 0 }}>
          <Icon name="lock" size={30} />
          <h1 style={{ marginTop: 10 }}>Sign in to view this developer</h1>
          <p className="muted">Create a free client account to see the full profile, the company that employs this developer, and to start a chat.</p>
          <div style={{ display: 'grid', gap: 10 }}>
            <Link href={`/signup/client?next=/developers/${id}`} className="btn btn-primary btn-block">Create a free client account</Link>
            <Link href={`/login?next=/developers/${id}`} className="btn btn-outline btn-block">I already have an account</Link>
          </div>
        </div>
      </div>
    );
  }

  const d = data.developer;
  const isOwner = user?.role === 'company';
  const company = d.company;

  return (
    <div className="container" style={{ padding: '32px 20px 60px' }}>
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Find developers', href: '/search' }, { label: d.name }]} />
      <div className="split" style={{ alignItems: 'flex-start', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)' }}>
        <div>
          <div className="card" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <div>
                <h1 style={{ fontSize: '2rem', margin: 0 }}>{d.name}{d.verified && <span className="verified-mark" style={{ fontSize: '0.85rem', verticalAlign: 'middle', marginLeft: 10 }}><Icon name="shield" size={14} /> Verified</span>}</h1>
                <p className="muted" style={{ margin: '4px 0 0', fontSize: '1.05rem' }}>{d.roleTitle} · {formatExperience(d.expMonths)} · {levelLabel(d.expMonths)}</p>
                {d.platformId && <p className="tiny muted" style={{ margin: '4px 0 0' }}>ID {d.platformId}{d.peid ? ` · PEID ${d.peid}` : ''}</p>}
              </div>
              {d.matchPercent !== undefined && <Match value={d.matchPercent} />}
            </div>
            <div className="chips" style={{ marginTop: 16 }}>
              {d.skills.map((s: any) => <span key={s.name} className="chip soft">{s.name}{s.years ? ` · ${s.years} yr` : ''}</span>)}
            </div>
            {(d.availability || d.rates) && (
              <dl className="kv" style={{ marginTop: 16, marginBottom: 0 }}>
                {d.availability && <><dt>Availability</dt><dd>{availabilityText(d.availability)}</dd></>}
                {d.rates?.monthlyPaise ? <><dt>Rate</dt><dd><strong>{formatINR(d.rates.monthlyPaise)}</strong> per month{d.rates.hourlyPaise ? ` · ${formatINR(d.rates.hourlyPaise)} per hour` : ''}</dd></> : <><dt>Rate</dt><dd className="muted">Ask the company in chat</dd></>}
                {d.skillTest && <><dt>Skill test</dt><dd><a href={d.skillTest.url} target="_blank" rel="noopener noreferrer">View result</a>{d.skillTest.note ? <span className="muted"> · {d.skillTest.note}</span> : null}</dd></>}
              </dl>
            )}
            {d.status !== 'listed' && <div className="notice" style={{ marginTop: 16, marginBottom: 0 }}>This developer is no longer listed.</div>}
          </div>

          <Section title="Projects" items={d.projects} empty="No projects added yet." render={(p: any) => (
            <li><div className="t">{p.name}</div><div className="s">{p.description}</div>{p.technologies?.length > 0 && <div className="chips" style={{ marginTop: 6 }}>{p.technologies.map((t: string) => <span key={t} className="chip soft">{t}</span>)}</div>}</li>
          )} />
          <Section title="Work experience" items={d.workExperience} empty="No work history added yet." render={(w: any) => (
            <li><div className="t">{w.role || 'Developer'} at {w.employer}</div><div className="s">{[w.from, w.to].filter(Boolean).join(' – ')}</div></li>
          )} />
          <Section title="Education" items={d.education} empty="No education added yet." render={(e: any) => (
            <li><div className="t">{e.degree}</div><div className="s">{[e.institute, e.year].filter(Boolean).join(' · ')}</div></li>
          )} />
        </div>

        <aside>
          {company && (
            <div className="card" style={{ marginBottom: 16 }}>
              <p className="tiny muted" style={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700, margin: '0 0 8px' }}>Employed by</p>
              <Link href={`/companies/${company.slug}`} style={{ fontFamily: 'var(--font-serif)', fontSize: '1.25rem', fontWeight: 600, color: 'var(--ink)' }}>{company.name}</Link>
              {company.verified && <span className="badge badge-ink" style={{ marginLeft: 8 }}><Icon name="shield" size={12} /> Verified</span>}
              {company.featured && <span className="badge badge-copper" style={{ marginLeft: 6 }}>Featured</span>}
              <div style={{ margin: '8px 0' }}><Stars value={company.ratingAvg ?? 0} count={company.reviewCount ?? 0} /></div>
              <p className="small muted" style={{ margin: 0 }}>Contact person: <strong style={{ color: 'var(--ink)' }}>{company.contactPerson}</strong></p>
              <p className="tiny muted" style={{ margin: '8px 0 0' }}>Phone and email are not shared. Use the chat below.</p>
            </div>
          )}
          {!isOwner && user?.role === 'client' && (
            <ProfileActions developerId={d.id} shortlisted={!!data.shortlisted} threadId={data.threadId} listed={d.status === 'listed'} hireCharge={data.hireCharge} />
          )}
          {isOwner && (
            <div className="card">
              <p className="small muted" style={{ margin: 0 }}>This is how clients see your developer. Edit the profile from your <Link href={`/company/developers/${d.id}`}>company area</Link>.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Section({ title, items, empty, render }: { title: string; items: any[]; empty: string; render: (x: any) => React.ReactNode }) {
  return (
    <section className="card" style={{ marginBottom: 20 }}>
      <h2 style={{ fontSize: '1.3rem' }}>{title}</h2>
      {items?.length ? <ul className="timeline">{items.map((x, i) => <span key={i} style={{ display: 'contents' }}>{render(x)}</span>)}</ul> : <p className="muted" style={{ margin: 0 }}>{empty}</p>}
    </section>
  );
}
