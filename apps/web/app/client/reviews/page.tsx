import Link from 'next/link';
import { api } from '@/lib/api';
import { Empty, Stars, StatusBadge } from '@/components/ui';
import { formatDate } from '@/lib/format';

export default async function ClientReviewsPage() {
  const data = await api<any>('/api/client/reviews');
  return (
    <>
      <div className="page-head"><div><h1>My reviews</h1><p>Reviews you have left for companies. Each one is checked by our team before it is published.</p></div></div>
      {data.reviews.length === 0 ? (
        <Empty title="No reviews yet" text="After you have exchanged messages with a company, you can review it from its company page." />
      ) : (
        <div className="grid grid-2">
          {data.reviews.map((r: any) => (
            <div className="card" key={r.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}><Link href={`/companies/${r.companySlug}`} style={{ fontWeight: 700, color: 'var(--ink)' }}>{r.companyName}</Link><StatusBadge status={r.status} /></div>
              <div style={{ margin: '6px 0' }}><Stars value={r.rating} /></div>
              {r.title && <p style={{ fontWeight: 600, margin: '4px 0' }}>{r.title}</p>}
              <p className="muted" style={{ margin: 0 }}>{r.body}</p>
              <p className="tiny muted" style={{ margin: '8px 0 0' }}>{formatDate(r.createdAt)}</p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
