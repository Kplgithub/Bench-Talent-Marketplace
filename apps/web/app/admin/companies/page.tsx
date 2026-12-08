import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { StatusBadge } from '@/components/ui';
import { ActionButton, ListSearch, Pager } from '@/components/admin/actions';

export default async function AdminCompanies({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const qs = new URLSearchParams({ page: String(page), size: '25', ...(sp.q ? { q: sp.q } : {}), ...(sp.status ? { status: sp.status } : {}) });
  const d = await api<any>(`/api/admin/companies?${qs}`);
  const statuses = ['', 'pending', 'approved', 'rejected', 'suspended'];
  return (
    <>
      <div className="page-head"><div><h1>Companies</h1><p>Approve new companies, verify them, or suspend them. Suspended companies disappear from search.</p></div></div>
      <ListSearch placeholder="Search by name or email" initial={sp.q ?? ''} />
      <div className="subtabs" style={{ marginBottom: 14 }}>
        {statuses.map((s) => <Link key={s} href={`/admin/companies${s ? `?status=${s}` : ''}`} className={(sp.status ?? '') === s ? 'active' : ''}>{s || 'All'}</Link>)}
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Company</th><th>Contact</th><th>Developers</th><th>Profile</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
          <tbody>
            {d.companies.map((c: any) => (
              <tr key={c.id}>
                <td><Link href={`/admin/companies/${c.id}`}><strong>{c.name}</strong></Link>{c.verified && <span className="badge badge-ink" style={{ marginLeft: 6 }}>verified</span>}<br /><span className="small muted">{c.location ?? ''}</span></td>
                <td>{c.contactPerson}<br /><span className="small muted">{c.workEmail}</span></td>
                <td>{c.developerCount}</td>
                <td>{c.completeness}%</td>
                <td><StatusBadge status={c.status} /></td>
                <td>{formatDate(c.createdAt)}</td>
                <td><div className="actions">
                  {c.status !== 'approved' && <ActionButton path={`/api/admin/companies/${c.id}/status`} body={{ status: 'approved' }} label="Approve" className="btn btn-primary btn-sm" />}
                  {c.status === 'pending' && <ActionButton path={`/api/admin/companies/${c.id}/status`} body={{ status: 'rejected' }} label="Reject" confirm="Confirm reject" />}
                  {c.status === 'approved' && <ActionButton path={`/api/admin/companies/${c.id}/status`} body={{ status: 'suspended' }} label="Suspend" confirm="Confirm suspend" />}
                </div></td>
              </tr>
            ))}
            {d.companies.length === 0 && <tr><td colSpan={7} className="muted">No companies match.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} size={25} total={d.total} />
    </>
  );
}
