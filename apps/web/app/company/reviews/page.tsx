import { roleBlock } from '@/components/company-role';
import { api } from '@/lib/api';
import { Empty, Stars, StatusBadge } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { AskForReview, RequestRemoval } from './actions';
import { ReviewSites } from './review-sites';
import '@/components/deal.css';
import { BRAND } from '@/lib/brand';

export default async function CompanyReviewsPage() {
  const blocked = await roleBlock('reviews');
  if (blocked) return blocked;
  const [data, ask, sites] = await Promise.all([api<any>('/api/company/reviews'), api<any>('/api/company/review-requests'), api<any>('/api/company/review-sources')]);
  return (
    <>
      <div className="page-head"><div><h1>Reviews</h1><p>Reviews from other sites (below) and reviews from clients on {BRAND} both count. Ask any client you have chatted with for a review, or a client can post one directly. Every new review goes live after a quick check by our team.</p></div></div>
      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', maxWidth: 420 }}>
        <div className="stat"><div className="value">{data.reviewCount > 0 ? data.ratingAvg.toFixed(1) : 'New'}</div><div className="label">Average rating</div></div>
        <div className="stat"><div className="value">{data.reviewCount}</div><div className="label">Published reviews</div></div>
      </div>
      <ReviewSites sources={sites.sources} staleDays={sites.staleDays} />
      <section className="card" style={{ margin: '20px 0' }}>
        <h2 style={{ fontSize: '1.2rem' }}>Ask for a review</h2>
        {ask.items.length === 0 ? <p className="muted small" style={{ margin: 0 }}>Clients you chat with appear here. We email them your request and show it in their account.</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>Client</th><th>About</th><th>Hired</th><th></th></tr></thead><tbody>
            {ask.items.map((i: any) => (
              <tr key={`${i.developerId}-${i.clientUserId}`}>
                <td>{i.clientName}</td><td>{i.developerName}</td><td>{i.hiredAt ? formatDate(i.hiredAt) : '—'}</td>
                <td>{i.reviewStatus === 'approved' ? <span className="badge badge-green">Reviewed</span> : i.reviewStatus === 'pending' ? <span className="review-wait">Review goes live shortly</span> : i.requestStatus === 'open' ? <span className="badge badge-amber">Request sent</span> : <AskForReview developerId={i.developerId} clientUserId={i.clientUserId} label="Ask for a review" />}</td>
              </tr>
            ))}
          </tbody></table></div>
        )}
      </section>
      {data.reviews.length === 0 ? <Empty title="No reviews yet" text="Ask a client you have chatted with for a review from the section above." /> : (
        <div className="grid grid-2">
          {data.reviews.map((r: any) => (
            <div className="card" key={r.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><Stars value={r.rating} />{r.status === 'pending' ? <span className="review-wait">Goes live shortly</span> : <StatusBadge status={r.status} />}</div>
              {r.status === 'pending' && <p className="tiny muted" style={{ margin: '6px 0 0' }}>Your review will be live in a short while, after our team checks it.</p>}
              {r.title && <p style={{ fontWeight: 600, margin: '8px 0 4px' }}>{r.title}</p>}
              <p className="muted" style={{ margin: 0 }}>{r.body}</p>
              <p className="tiny muted" style={{ margin: '8px 0 0' }}>{r.clientName} · {formatDate(r.createdAt)}</p>
              {r.canRequestRemoval && <RequestRemoval reviewId={r.id} />}
              {r.removalRequested && <p className="small" style={{ margin: '8px 0 0' }}><span className="badge badge-amber">Our team is checking this review</span></p>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
