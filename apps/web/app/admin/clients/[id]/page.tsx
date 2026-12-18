import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiOrNull } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { Breadcrumbs, StatusBadge } from '@/components/ui';
import { ActionButton } from '@/components/admin/actions';

export default async function AdminClientDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await apiOrNull<any>(`/api/admin/clients/${id}`);
  if (!d) notFound();
  const c = d.client;
  return (
    <>
      <Breadcrumbs items={[{ label: 'Clients', href: '/admin/clients' }, { label: c.name }]} />
      <div className="page-head">
        <div><h1>{c.name} <StatusBadge status={c.status} /></h1><p>{c.email}{c.companyName ? ` · ${c.companyName}` : ''} · joined {formatDate(c.createdAt)}</p></div>
        <div className="actions">
          {c.status === 'active' ? <ActionButton path={`/api/admin/clients/${c.id}/status`} body={{ status: 'suspended' }} label="Suspend" confirm="Confirm suspend" /> : <ActionButton path={`/api/admin/clients/${c.id}/status`} body={{ status: 'active' }} label="Reactivate" />}
        </div>
      </div>
      <div className="mini-stats">
        <div className="kpi"><div className="k-label">Chats</div><div className="k-value">{d.stats.chats}</div></div>
        <div className="kpi"><div className="k-label">Shortlisted</div><div className="k-value">{d.stats.shortlisted}</div></div>
        <div className="kpi"><div className="k-label">Requirements</div><div className="k-value">{d.stats.requirements}</div></div>
        <div className="kpi"><div className="k-label">Detail requests</div><div className="k-value">{d.stats.detailRequests}</div></div>
        <div className="kpi"><div className="k-label">Hires</div><div className="k-value">{d.stats.hires}</div></div>
        <div className="kpi"><div className="k-label">Reviews written</div><div className="k-value">{d.stats.reviews}</div></div>
      </div>
      <div className="detail-grid">
        <section className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Details</h2>
          <dl className="dl">
            <dt>Email</dt><dd>{c.email}</dd>
            <dt>Company</dt><dd>{c.companyName ?? '—'}</dd>
            <dt>Signs in with</dt><dd>{c.signIn}</dd>
            <dt>Joined</dt><dd>{formatDate(c.createdAt)}</dd>
            <dt>Last login</dt><dd>{c.lastLoginAt ? formatDate(c.lastLoginAt, true) : 'Never'}</dd>
          </dl>
        </section>
        <section className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Requirements ({d.requirements.length})</h2>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="table">
              <thead><tr><th>Title</th><th>Status</th><th>Posted</th></tr></thead>
              <tbody>
                {d.requirements.map((r: any) => <tr key={r.id}><td>{r.title}</td><td><StatusBadge status={r.status} /></td><td>{formatDate(r.createdAt)}</td></tr>)}
                {d.requirements.length === 0 && <tr><td colSpan={3} className="muted">No requirements posted.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <section className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: '1.2rem' }}>Chats ({d.chats.length})</h2>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table className="table">
            <thead><tr><th>Company</th><th>Developer</th><th>Messages</th><th>Status</th><th>Last message</th></tr></thead>
            <tbody>
              {d.chats.map((t: any) => <tr key={t.id}><td><Link href={`/admin/companies/${t.companyId}`}>{t.companyName}</Link></td><td>{t.developerName ?? '—'}</td><td>{t.messages}</td><td><StatusBadge status={t.reported ? 'reported' : t.status} /></td><td>{formatDate(t.lastMessageAt ?? t.createdAt)}</td></tr>)}
              {d.chats.length === 0 && <tr><td colSpan={5} className="muted">No chats yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <div className="detail-grid">
        <section className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Shortlist ({d.shortlist.length})</h2>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="table">
              <thead><tr><th>Developer</th><th>Company</th><th>Added</th></tr></thead>
              <tbody>
                {d.shortlist.map((x: any) => <tr key={x.id}><td><Link href={`/admin/developers/${x.id}`}>{x.name}</Link><br /><span className="small muted">{x.roleTitle}</span></td><td>{x.companyName}</td><td>{formatDate(x.createdAt)}</td></tr>)}
                {d.shortlist.length === 0 && <tr><td colSpan={3} className="muted">Nothing shortlisted.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Reviews written ({d.reviews.length})</h2>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="table">
              <thead><tr><th>Company</th><th>Rating</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {d.reviews.map((r: any) => <tr key={r.id}><td>{r.companyName}</td><td>{r.rating}★</td><td><StatusBadge status={r.status} /></td><td>{formatDate(r.createdAt)}</td></tr>)}
                {d.reviews.length === 0 && <tr><td colSpan={4} className="muted">No reviews written.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
