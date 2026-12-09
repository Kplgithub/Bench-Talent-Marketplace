import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiOrNull } from '@/lib/api';
import { formatDate, formatExperience, formatINR } from '@/lib/format';
import { Breadcrumbs, StatusBadge } from '@/components/ui';
import { ActionButton } from '@/components/admin/actions';

export default async function AdminDeveloperDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await apiOrNull<any>(`/api/admin/developers/${id}`);
  if (!d) notFound();
  const x = d.developer;
  const rates = x.rates ?? {};
  return (
    <>
      <Breadcrumbs items={[{ label: 'Developers', href: '/admin/developers' }, { label: x.name }]} />
      <div className="page-head">
        <div><h1>{x.name} <StatusBadge status={x.status} />{x.verified && <span className="badge badge-ink" style={{ marginLeft: 6 }}>verified</span>}</h1><p>{x.roleTitle} · {formatExperience(x.expMonths)} · <Link href={`/admin/companies/${x.companyId}`}>{x.companyName}</Link></p></div>
        <div className="actions">
          <ActionButton path={`/api/admin/developers/${x.id}/verified`} body={{ verified: !x.verified }} label={x.verified ? 'Unverify' : 'Verify'} />
          {x.status === 'listed' && <ActionButton path={`/api/admin/developers/${x.id}/status`} body={{ status: 'hidden' }} label="Hide" />}
          {x.status === 'hidden' && x.listing && <ActionButton path={`/api/admin/developers/${x.id}/status`} body={{ status: 'listed' }} label="Show again" />}
          <ActionButton path={`/api/admin/developers/${x.id}/status`} body={{ status: 'removed' }} label="Remove" confirm="Confirm remove" />
          {x.status === 'listed' && <Link href={`/developers/${x.id}`} className="btn btn-ghost btn-sm" target="_blank">Public page</Link>}
        </div>
      </div>
      <div className="mini-stats">
        <div className="kpi"><div className="k-label">Chats</div><div className="k-value">{d.stats.chats}</div></div>
        <div className="kpi"><div className="k-label">Shortlisted</div><div className="k-value">{d.stats.shortlisted}</div></div>
        <div className="kpi"><div className="k-label">Detail requests</div><div className="k-value">{d.stats.detailRequests}</div></div>
        <div className="kpi"><div className="k-label">Offers</div><div className="k-value">{d.stats.offers}</div></div>
      </div>
      <div className="detail-grid">
        <section className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Details</h2>
          <dl className="dl">
            <dt>Platform ID</dt><dd>{x.platformId}</dd>
            <dt>PEID</dt><dd>{x.peid ?? '—'}</dd>
            <dt>Email</dt><dd>{x.email ?? '—'}</dd>
            <dt>Company</dt><dd><Link href={`/admin/companies/${x.companyId}`}>{x.companyName}</Link> <StatusBadge status={x.companyStatus} /></dd>
            <dt>Engagement</dt><dd>{x.engagement ?? '—'}</dd>
            <dt>Monthly rate</dt><dd>{rates.monthlyPaise ? formatINR(rates.monthlyPaise) : '—'}</dd>
            <dt>Hourly rate</dt><dd>{rates.hourlyPaise ? formatINR(rates.hourlyPaise) : '—'}</dd>
            <dt>Listed until</dt><dd>{x.listing ? formatDate(x.listing.endsAt) : '—'}</dd>
            <dt>Resume</dt><dd>{x.hasResume ? 'Uploaded' : 'None'}</dd>
            <dt>Skill test</dt><dd>{x.skillTest ? <a href={x.skillTest.url} target="_blank" rel="noopener noreferrer">Open</a> : '—'}</dd>
            <dt>Added</dt><dd>{formatDate(x.createdAt)}</dd>
            <dt>Last updated</dt><dd>{formatDate(x.updatedAt)}</dd>
          </dl>
        </section>
        <section className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Skills</h2>
          <div className="chips">{(x.skills ?? []).map((s: any) => <span key={s.name} className="chip">{s.name}{s.years ? ` · ${s.years} yr` : ''}</span>)}{!(x.skills ?? []).length && <span className="muted small">No skills added.</span>}</div>
          <h2 style={{ fontSize: '1.2rem', marginTop: 18 }}>Work experience</h2>
          {(x.workExperience ?? []).length ? <ul className="small">{x.workExperience.map((w: any, i: number) => <li key={i}><strong>{w.title ?? w.role}</strong>{w.company ? ` at ${w.company}` : ''}{w.from ? ` · ${w.from}${w.to ? ` to ${w.to}` : ''}` : ''}</li>)}</ul> : <p className="muted small">None added.</p>}
          <h2 style={{ fontSize: '1.2rem', marginTop: 18 }}>Education</h2>
          {(x.education ?? []).length ? <ul className="small">{x.education.map((e: any, i: number) => <li key={i}>{e.degree ?? e.title}{e.institute ?? e.school ? `, ${e.institute ?? e.school}` : ''}{e.year ? ` (${e.year})` : ''}</li>)}</ul> : <p className="muted small">None added.</p>}
          <h2 style={{ fontSize: '1.2rem', marginTop: 18 }}>Projects</h2>
          {(x.projects ?? []).length ? <ul className="small">{x.projects.map((p: any, i: number) => <li key={i}><strong>{p.title ?? p.name}</strong>{p.description ? `: ${p.description}` : ''}</li>)}</ul> : <p className="muted small">None added.</p>}
        </section>
      </div>
      <div className="detail-grid">
        <section className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Chats ({d.chats.length})</h2>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="table">
              <thead><tr><th>Client</th><th>Messages</th><th>Status</th><th>Last message</th></tr></thead>
              <tbody>
                {d.chats.map((t: any) => <tr key={t.id}><td>{t.clientName}</td><td>{t.messages}</td><td><StatusBadge status={t.reported ? 'reported' : t.status} /></td><td>{formatDate(t.lastMessageAt ?? t.createdAt)}</td></tr>)}
                {d.chats.length === 0 && <tr><td colSpan={4} className="muted">No chats yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Detail requests ({d.detailRequests.length})</h2>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="table">
              <thead><tr><th>Client</th><th>Status</th><th>Asked</th></tr></thead>
              <tbody>
                {d.detailRequests.map((r: any) => <tr key={r.id}><td>{r.clientName}</td><td><StatusBadge status={r.status} /></td><td>{formatDate(r.createdAt)}</td></tr>)}
                {d.detailRequests.length === 0 && <tr><td colSpan={3} className="muted">No requests yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
