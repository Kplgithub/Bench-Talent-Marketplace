import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate, timeAgo } from '@/lib/format';

export default async function AdminAllChats({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const status = sp.status === 'active' || sp.status === 'closed' ? sp.status : '';
  const term = sp.q ?? '';
  const d = await api<any>(`/api/admin/chats?status=${status}&q=${encodeURIComponent(term)}`);
  return (
    <>
      <div className="page-head"><div><h1>All conversations</h1><p>See which company is talking to which client. Message text stays private and can be opened only when one side reports the chat.</p></div></div>
      <div className="subtabs" style={{ marginBottom: 14 }}>
        <Link href="/admin/chats/all" className={!status ? 'active' : ''}>all</Link>
        <Link href="/admin/chats/all?status=active" className={status === 'active' ? 'active' : ''}>active</Link>
        <Link href="/admin/chats/all?status=closed" className={status === 'closed' ? 'active' : ''}>closed</Link>
        <Link href="/admin/chats">reported</Link>
      </div>
      <form className="toolbar" action="/admin/chats/all" style={{ marginBottom: 14 }}>
        {status && <input type="hidden" name="status" value={status} />}
        <input name="q" className="input" defaultValue={term} placeholder="Search company, client or developer" aria-label="Search conversations" />
        <button className="btn btn-outline">Search</button>
      </form>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Company</th><th>Client</th><th>Developer</th><th>Messages</th><th>Last message</th><th>Status</th></tr></thead>
          <tbody>
            {d.threads.map((t: any) => (
              <tr key={t.id}>
                <td><Link href={`/admin/companies/${t.companyId}`}>{t.companyName}</Link></td>
                <td>{t.clientName}{t.clientCompany ? <span className="small muted"><br />{t.clientCompany}</span> : null}</td>
                <td>{t.developerName}{t.developerStatus === 'hired' ? <span className="badge badge-green" style={{ marginLeft: 6 }}>Hired</span> : null}</td>
                <td>{t.clientMessages} from client, {t.companyMessages} from company</td>
                <td>{t.lastMessageAt ? `${timeAgo(t.lastMessageAt)} (${formatDate(t.lastMessageAt)})` : 'No messages yet'}</td>
                <td>{t.status === 'closed' ? <span className="badge badge-grey">Closed</span> : <span className="badge badge-green">Active</span>}{t.reported ? <span className="badge badge-amber" style={{ marginLeft: 6 }}>Reported</span> : null}</td>
              </tr>
            ))}
            {d.threads.length === 0 && <tr><td colSpan={6} className="muted">No conversations match.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
