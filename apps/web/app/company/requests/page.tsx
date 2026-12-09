import { api } from '@/lib/api';
import { Empty } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { RequestActions } from './actions';

export const metadata = { title: 'Client requests' };

export default async function RequestsPage() {
  const data = await api<any>('/api/company/requests');
  const price = data.pricePerDeveloperPaise as number;
  const gst = data.gstPercent as number;
  const total = price + Math.round((price * gst) / 100);
  return (
    <>
      <div className="page-head"><div><h1>Client requests</h1><p>A client who shortlists one of your developers asks to see your company details. When you approve, the developer is listed for one month and the client sees your company name. If the developer is not hired by month end, {data.refundPercent}% is refunded to you.</p></div></div>
      {data.requests.length === 0 ? (
        <Empty title="No requests yet" text="When a client shortlists one of your developers, the request shows up here." />
      ) : (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead><tr><th>Client</th><th>Developer</th><th>Asked on</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.requests.map((r: any) => (
                <tr key={r.id}>
                  <td><strong>{r.clientName}</strong><div className="small muted">{r.clientCompany}</div></td>
                  <td>{r.developerName}<div className="small muted">{r.roleTitle}</div></td>
                  <td>{formatDate(r.createdAt)}</td>
                  <td><span className={`badge ${r.status === 'approved' ? 'badge-green' : r.status === 'declined' ? 'badge-grey' : 'badge-amber'}`}>{r.status}</span></td>
                  <td style={{ textAlign: 'right' }}>{r.status === 'pending' && <RequestActions id={r.id} totalPaise={total} slotsAvailable={data.slots?.available ?? 0} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
