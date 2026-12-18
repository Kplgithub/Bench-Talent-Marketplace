import Link from 'next/link';
import { GUARANTEE } from '@benchhire/shared';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { Empty } from '@/components/ui';

export const metadata = { title: 'Replacement guarantee' };

const LABEL: Record<string, string> = { open: 'Waiting for company', offered: 'Replacement offered', hired: 'Replacement hired', credit_used: 'Free hire used', expired: 'No offer in time' };

export default async function ReplacementsPage() {
  const d = await api<{ claims: any[] }>('/api/admin/replacements');
  return (
    <>
      <div className="page-head"><div><h1>Replacement guarantee</h1><p>Clients can ask for a replacement within {GUARANTEE.windowDays} days of a hire. The company has {GUARANTEE.replyHours} hours to offer one. If it does not, the client&apos;s next hire has no hiring fee. Follow up with companies that are close to the deadline.</p></div></div>
      {d.claims.length === 0 ? <Empty title="No replacement requests yet" text="Requests from clients appear here." /> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Hired developer</th><th>Client</th><th>Reason</th><th>Status</th><th>Deadline</th></tr></thead>
          <tbody>{d.claims.map((c) => (
            <tr key={c.id}>
              <td><Link href={`/admin/developers/${c.developerId}`}><strong>{c.developerName}</strong></Link><div className="tiny muted"><Link href={`/admin/companies/${c.companyId}`}>{c.companyName}</Link></div></td>
              <td className="small">{c.clientName}<div className="tiny muted">{c.clientEmail}</div></td>
              <td className="small">{c.reasonLabel}{c.note && <div className="tiny muted">{c.note}</div>}</td>
              <td><span className={`badge ${c.status === 'open' ? 'badge-amber' : c.status === 'expired' ? 'badge-red' : 'badge-green'}`}>{LABEL[c.status] ?? c.status}</span>{c.replacementDeveloperName && <div className="tiny muted">{c.replacementDeveloperName}</div>}</td>
              <td className="small muted">{formatDate(c.deadline, true)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
