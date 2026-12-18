import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, api } from '@/lib/api';
import { formatDate, formatExperience, formatINR } from '@/lib/format';
import { Icon, Stars, StatusBadge } from '@/components/ui';
import { ProposalActions, RequirementAlerts, ToggleRequirement } from './actions';

export default async function RequirementPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  let data: any;
  try { data = await api(`/api/client/requirements/${id}`); } catch (e) { if (e instanceof ApiError && e.status === 404) notFound(); throw e; }
  const r = data.requirement;
  const compareIds = data.proposals.filter((p: any) => p.status !== 'declined').map((p: any) => p.developer.id).slice(0, 4);
  return (
    <>
      <div className="page-head">
        <div><h1>{r.title}</h1><p><StatusBadge status={r.status === 'open' ? 'active' : 'closed'} /> Posted {formatDate(r.createdAt)} · {data.proposals.length} proposal{data.proposals.length === 1 ? '' : 's'}</p></div>
        <div className="actions"><Link href="/client/requirements" className="btn btn-ghost">All requirements</Link><ToggleRequirement id={r.id} open={r.status === 'open'} /></div>
      </div>
      {r.status === 'open' && <div style={{ margin: '0 0 14px' }}><RequirementAlerts id={r.id} on={r.alerts} /></div>}
      {sp.posted && <div className="form-success">Posted. Companies with matching developers have been emailed. Proposals show up here.</div>}
      <div className="split" style={{ alignItems: 'flex-start', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)' }}>
        <div>
          <h2 style={{ fontSize: '1.3rem' }}>Proposals</h2>
          {data.proposals.length === 0 ? <div className="empty"><h3>No proposals yet</h3><p className="muted" style={{ margin: 0 }}>Companies usually reply within a day. You can also <Link href={`/search?q=${encodeURIComponent(r.skills.join(' '))}`}>search the bench</Link> meanwhile.</p></div> : (
            <div className="stack">
              {compareIds.length >= 2 && <p className="small" style={{ margin: 0 }}><Link href={`/client/compare?ids=${compareIds.join(',')}`} className="btn btn-sm btn-outline">Compare these developers side by side</Link></p>}
              {data.proposals.map((p: any) => (
                <article key={p.id} className="card" style={{ opacity: p.status === 'declined' ? 0.6 : 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                    <div>
                      <Link href={`/developers/${p.developer.id}`} style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', fontWeight: 600, color: 'var(--ink)' }}>{p.developer.name}</Link>
                      {p.developer.verified && <span className="verified-mark"><Icon name="shield" size={12} /> Verified</span>}
                      <div className="small muted">{p.developer.roleTitle} · {formatExperience(p.developer.expMonths)} · {p.company.name}{p.company.verified ? ' (verified company)' : ''}</div>
                      <div style={{ marginTop: 4 }}><Stars value={p.company.ratingAvg ?? 0} count={p.company.reviewCount ?? 0} /></div>
                    </div>
                    <StatusBadge status={p.status === 'sent' ? 'pending' : p.status === 'shortlisted' ? 'listed' : 'rejected'} />
                  </div>
                  <div className="chips" style={{ margin: '10px 0' }}>{p.developer.skills.slice(0, 6).map((s: any) => <span key={s.name} className="chip soft">{s.name}{s.years ? ` · ${s.years}y` : ''}</span>)}</div>
                  <p style={{ margin: '0 0 10px' }}>{p.message}</p>
                  <div className="small muted" style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                    {p.ratePaise ? <span>Rate: <strong style={{ color: 'var(--ink)' }}>{formatINR(p.ratePaise)}</strong> / {p.rateUnit}</span> : null}
                    {p.availableFrom && <span>Available from {formatDate(p.availableFrom)}</span>}
                    <span>Received {formatDate(p.createdAt)}</span>
                  </div>
                  <ProposalActions id={p.id} status={p.status} threadId={p.threadId} developerId={p.developer.id} listed={p.developer.listed} />
                </article>
              ))}
            </div>
          )}
        </div>
        <aside className="card">
          <h2 style={{ fontSize: '1.15rem' }}>What you asked for</h2>
          <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{r.description}</p>
          <dl className="kv">
            <dt>Skills</dt><dd>{r.skills.join(', ')}</dd>
            <dt>Experience</dt><dd>{r.minYears}+ years</dd>
            <dt>Engagement</dt><dd>{r.engagement}</dd>
            {r.budgetPaise ? <><dt>Budget</dt><dd>{formatINR(r.budgetPaise)} / {r.budgetUnit}</dd></> : null}
            {r.startDate && <><dt>Start</dt><dd>{formatDate(r.startDate)}</dd></>}
            {r.durationMonths && <><dt>Duration</dt><dd>{r.durationMonths} months</dd></>}
          </dl>
        </aside>
      </div>
    </>
  );
}
