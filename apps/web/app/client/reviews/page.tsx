import Link from 'next/link';
import { api } from '@/lib/api';
import { Empty, Stars, StatusBadge } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { ReviewRequestForm, DirectReviewForm } from './review-form';
import '@/components/deal.css';

export default async function ClientReviewsPage() {
  const [data, open, can] = await Promise.all([api<any>('/api/client/reviews'), api<any>('/api/client/review-requests'), api<any>('/api/client/reviewable')]);
  const asked = new Set(open.requests.map((r: any) => r.companyName));
  return (
    <>
      <div className="page-head"><div><h1>My reviews</h1><p>Review any company you have chatted with, or answer a company&apos;s review request. Every review goes live after a quick check by our team.</p></div></div>
      {open.requests.length > 0 && <div className="stack" style={{ marginBottom: 20 }}>{open.requests.map((r: any) => <ReviewRequestForm key={r.id} id={r.id} companyName={r.companyName} developerName={r.developerName} checkin={r.kind === 'checkin'} />)}</div>}
      {can.companies.filter((c: any) => !asked.has(c.name)).length > 0 && (
        <section style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: '1.2rem' }}>Write a review</h2>
          <div className="stack">{can.companies.filter((c: any) => !asked.has(c.name)).map((c: any) => <DirectReviewForm key={c.id} companyId={c.id} companyName={c.name} developerName={c.developerName} />)}</div>
        </section>
      )}
      {data.reviews.length === 0 ? (
        <Empty title="No reviews yet" text="After you have exchanged messages with a company, you can review it from its company page." />
      ) : (
        <div className="grid grid-2">
          {data.reviews.map((r: any) => (
            <div className="card" key={r.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}><Link href={`/companies/${r.companySlug}`} style={{ fontWeight: 700, color: 'var(--ink)' }}>{r.companyName}</Link>{r.status === 'pending' ? <span className="review-wait">Goes live shortly</span> : <StatusBadge status={r.status} />}</div>
              {r.status === 'pending' && <p className="tiny muted" style={{ margin: '6px 0 0' }}>Thanks! Your review will be live in a short while, after our team checks it.</p>}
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
