import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { StatusBadge } from '@/components/ui';
import { ActionButton, ListSearch, Pager } from '@/components/admin/actions';

export default async function AdminClients({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const qs = new URLSearchParams({ page: String(page), size: '25', ...(sp.q ? { q: sp.q } : {}), ...(sp.status ? { status: sp.status } : {}) });
  const statuses = ['', 'active', 'suspended'];
  const d = await api<any>(`/api/admin/clients?${qs}`);
  return (
    <>
      <div className="page-head"><div><h1>Clients</h1><p>People who hire. Suspending a client blocks login and chat.</p></div></div>
      <ListSearch placeholder="Search by name, email or company" initial={sp.q ?? ''} />
      <div className="subtabs" style={{ marginBottom: 14 }}>
        {statuses.map((st) => <Link key={st} href={`/admin/clients${st ? `?status=${st}` : ''}`} className={(sp.status ?? '') === st ? 'active' : ''}>{st || 'All'}</Link>)}
      </div>
      <p className="list-count">{d.total} client{d.total === 1 ? '' : 's'}</p>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Client</th><th>Company</th><th>Chats</th><th>Shortlisted</th><th>Status</th><th>Joined</th><th>Last login</th><th>Actions</th></tr></thead>
          <tbody>
            {d.clients.map((c: any) => (
              <tr key={c.id}>
                <td><Link href={`/admin/clients/${c.id}`}><strong>{c.name}</strong></Link><br /><span className="small muted">{c.email}</span></td>
                <td>{c.companyName ?? '—'}</td><td>{c.threads}</td><td>{c.shortlisted}</td>
                <td><StatusBadge status={c.status} /></td><td>{formatDate(c.createdAt)}</td><td>{c.lastLoginAt ? formatDate(c.lastLoginAt) : '—'}</td>
                <td><div className="actions">
                  {c.status === 'active' ? <ActionButton path={`/api/admin/clients/${c.id}/status`} body={{ status: 'suspended' }} label="Suspend" confirm="Confirm suspend" /> : <ActionButton path={`/api/admin/clients/${c.id}/status`} body={{ status: 'active' }} label="Reactivate" />}
                  <ActionButton path={`/api/admin/clients/${c.id}`} method="DELETE" label="Delete" confirm="Delete permanently" />
                </div></td>
              </tr>
            ))}
            {d.clients.length === 0 && <tr><td colSpan={9} className="muted">No clients match.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} size={25} total={d.total} />
    </>
  );
}
