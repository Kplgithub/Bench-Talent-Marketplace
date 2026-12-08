import { api } from '@/lib/api';
import { Empty, Stars, StatusBadge } from '@/components/ui';
import { formatDate } from '@/lib/format';

export default async function CompanyReviewsPage() {
  const data = await api<any>('/api/company/reviews');
  return (
    <>
      <div className="page-head"><div><h1>Reviews</h1><p>Clients can review you after a real conversation. Reviews are checked by the platform team before they appear on your page.</p></div></div>
      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', maxWidth: 420 }}>
        <div className="stat"><div className="value">{data.reviewCount > 0 ? data.ratingAvg.toFixed(1) : 'New'}</div><div className="label">Average rating</div></div>
        <div className="stat"><div className="value">{data.reviewCount}</div><div className="label">Published reviews</div></div>
      </div>
      {data.reviews.length === 0 ? <Empty title="No reviews yet" text="Answer client chats promptly: reviews come from clients who have talked to you." /> : (
        <div className="grid grid-2">
          {data.reviews.map((r: any) => (
            <div className="card" key={r.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Stars value={r.rating} /><StatusBadge status={r.status} /></div>
              {r.title && <p style={{ fontWeight: 600, margin: '8px 0 4px' }}>{r.title}</p>}
              <p className="muted" style={{ margin: 0 }}>{r.body}</p>
              <p className="tiny muted" style={{ margin: '8px 0 0' }}>{r.clientName} · {formatDate(r.createdAt)}</p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
