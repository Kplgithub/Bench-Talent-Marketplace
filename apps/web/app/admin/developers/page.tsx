import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate, formatExperience } from '@/lib/format';
import { StatusBadge } from '@/components/ui';
import { ActionButton, ListSearch, Pager } from '@/components/admin/actions';
import { EditDeveloper } from './edit';

export default async function AdminDevelopers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const qs = new URLSearchParams({ page: String(page), size: '25', ...(sp.q ? { q: sp.q } : {}), ...(sp.duplicates ? { duplicates: '1' } : {}), ...(sp.status ? { status: sp.status } : {}) });
  const statuses = ['', 'listed', 'hired', 'hidden', 'draft'];
  const d = await api<any>(`/api/admin/developers?${qs}`);
  return (
    <>
      <div className="page-head"><div><h1>Developers</h1><p>Every developer added by a company. Search by name, PEID, platform ID, email or company.</p></div></div>
      <ListSearch placeholder="Search developers" initial={sp.q ?? ''} extra={<Link href={sp.duplicates ? '/admin/developers' : '/admin/developers?duplicates=1'} className={`btn btn-sm ${sp.duplicates ? 'btn-primary' : 'btn-ghost'}`}>Possible duplicates</Link>} />
      <div className="subtabs" style={{ marginBottom: 14 }}>
        {statuses.map((st) => <Link key={st} href={`/admin/developers${st ? `?status=${st}` : ''}`} className={(sp.status ?? '') === st && !sp.duplicates ? 'active' : ''}>{st || 'All'}</Link>)}
      </div>
      <p className="list-count">{d.total} developer{d.total === 1 ? '' : 's'}</p>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Developer</th><th>Company</th><th>PEID</th><th>Role</th><th>Exp.</th><th>Status</th><th>Listed until</th><th>Actions</th></tr></thead>
          <tbody>
            {d.developers.map((x: any) => (
              <tr key={x.id}>
                <td><Link href={`/admin/developers/${x.id}`}><strong>{x.name}</strong></Link><br /><span className="small muted">{x.platformId}{x.email ? ` · ${x.email}` : ''}</span></td>
                <td><Link href={`/admin/companies/${x.companyId}`}>{x.companyName}</Link></td>
                <td>{x.peid ?? <span className="muted">none</span>}</td>
                <td>{x.roleTitle}</td><td>{formatExperience(x.expMonths)}</td>
                <td><StatusBadge status={x.status} /></td>
                <td>{x.listing ? formatDate(x.listing.endsAt) : '—'}</td>
                <td><div className="actions">
                  <EditDeveloper dev={x} />
                  {x.status === 'listed' && <ActionButton path={`/api/admin/developers/${x.id}/status`} body={{ status: 'hidden' }} label="Hide" />}
                  {x.status === 'hidden' && x.listing && <ActionButton path={`/api/admin/developers/${x.id}/status`} body={{ status: 'listed' }} label="Show" />}
                  <ActionButton path={`/api/admin/developers/${x.id}/status`} body={{ status: 'removed' }} label="Remove" confirm="Confirm remove" />
                </div></td>
              </tr>
            ))}
            {d.developers.length === 0 && <tr><td colSpan={8} className="muted">No developers match.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} size={25} total={d.total} />
    </>
  );
}
