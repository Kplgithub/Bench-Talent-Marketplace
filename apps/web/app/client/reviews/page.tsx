import Link from 'next/link';
import { api } from '@/lib/api';
import { Empty, Stars, StatusBadge } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { ReviewRequestForm } from './review-form';

export default async function ClientReviewsPage() {
  const [data, open] = await Promise.all([api<any>('/api/client/reviews'), api<any>('/api/client/review-requests')]);
  return (
    <>
      <div className="page-head"><div><h1>My reviews</h1><p>Reviews you have left for companies. Companies can ask you for a review after you hire a developer through them.</p></div></div>
      {open.requests.length > 0 && <div className="stack" style={{ marginBottom: 20 }}>{open.requests.map((r: any) => <ReviewRequestForm key={r.id} id={r.id} companyName={r.companyName} developerName={r.developerName} />)}</div>}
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
