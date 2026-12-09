import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { ActionButton } from '@/components/admin/actions';

export default async function AdminReportedChats() {
  const d = await api<any>('/api/admin/chats/reported');
  return (
    <>
      <div className="page-head"><div><h1>Reported chats</h1><p>Chats are private. Only a conversation that one side reported can be opened here.</p></div></div>
      <div className="subtabs" style={{ marginBottom: 14 }}><Link href="/admin/chats/all">all</Link><Link href="/admin/chats/all?status=active">active</Link><Link href="/admin/chats/all?status=closed">closed</Link><Link href="/admin/chats" className="active">reported</Link></div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Client</th><th>Company</th><th>Developer</th><th>Reported by</th><th>Reason</th><th>Reported</th><th></th></tr></thead>
          <tbody>
            {d.threads.map((t: any) => (
              <tr key={t.id}>
                <td>{t.clientName}</td><td>{t.companyName}</td><td>{t.developerName}</td><td>{t.reportedBy ?? '—'}</td><td>{t.reason}</td><td>{formatDate(t.reportedAt, true)}</td>
                <td><div className="actions"><Link href={`/admin/chats/${t.id}`} className="btn btn-outline btn-sm">Open</Link><ActionButton path={`/api/admin/chats/${t.id}/resolve`} label="Mark resolved" /></div></td>
              </tr>
            ))}
            {d.threads.length === 0 && <tr><td colSpan={7} className="muted">No reported chats.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
