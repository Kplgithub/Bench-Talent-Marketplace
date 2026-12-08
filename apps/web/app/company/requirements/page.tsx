import { api } from '@/lib/api';
import { formatDate, formatINR } from '@/lib/format';
import { Empty } from '@/components/ui';
import { ProposalForm } from './proposal-form';

export default async function CompanyRequirementsPage() {
  const data = await api<any>('/api/company/requirements');
  return (
    <>
      <div className="page-head"><div><h1>Client requirements</h1><p>Open requirements that match your listed developers' skills. Propose a developer with a short message and your rate.</p></div></div>
      {data.requirements.length === 0 ? <Empty title="No matching requirements right now" text="You get an email when a client posts a requirement that matches one of your listed developers." /> : (
        <div className="stack">
          {data.requirements.map((r: any) => (
            <article key={r.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <h2 style={{ fontSize: '1.2rem', margin: 0 }}>{r.title}</h2>
                  <div className="small muted">Posted {formatDate(r.createdAt)} by {r.clientName}{r.clientCompany ? `, ${r.clientCompany}` : ''} · {r.proposalCount} proposal{r.proposalCount === 1 ? '' : 's'} so far</div>
                </div>
                <div className="small" style={{ textAlign: 'right' }}>
                  {r.budgetPaise ? <div>Budget <strong>{formatINR(r.budgetPaise)}</strong> / {r.budgetUnit}</div> : null}
                  <div className="muted">{r.minYears}+ years · {r.engagement}{r.durationMonths ? ` · ${r.durationMonths} months` : ''}{r.startDate ? ` · from ${formatDate(r.startDate)}` : ''}</div>
                </div>
              </div>
              <p style={{ margin: '10px 0', whiteSpace: 'pre-wrap' }}>{r.description}</p>
              <div className="chips">{r.skills.map((s: string) => <span key={s} className="chip soft">{s}</span>)}</div>
              {r.mine.length > 0 && <div className="notice info" style={{ marginTop: 12, marginBottom: 0 }}>You proposed: {r.mine.map((m: any) => `${m.developerName} (${m.status})`).join(', ')}.</div>}
              {r.matching.filter((m: any) => !r.mine.some((x: any) => x.developerId === m.id)).length > 0 && (
                <ProposalForm requirementId={r.id} developers={r.matching.filter((m: any) => !r.mine.some((x: any) => x.developerId === m.id))} />
              )}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
