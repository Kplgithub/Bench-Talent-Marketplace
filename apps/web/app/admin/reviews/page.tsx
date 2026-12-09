import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { Stars, StatusBadge } from '@/components/ui';
import { ActionButton } from '@/components/admin/actions';

export default async function AdminReviews({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const status = sp.status ?? 'pending';
  const d = await api<any>(`/api/admin/reviews?status=${status === 'all' ? '' : status}`);
  const tabs = ['pending', 'removal', 'approved', 'reported', 'removed', 'all'];
  return (
    <>
      <div className="page-head"><div><h1>Reviews</h1><p>Only clients who actually chatted with a company can leave a review. Approve them before they show on the company page.</p></div></div>
      <div className="subtabs" style={{ marginBottom: 14 }}>
        {tabs.map((t) => <Link key={t} href={`/admin/reviews?status=${t}`} className={status === t ? 'active' : ''}>{t === 'removal' ? 'removal requests' : t}</Link>)}
      </div>
      <div className="stack">
        {d.reviews.map((r: any) => (
          <article key={r.id} className="card review-admin">
            <div className="review-admin-head">
              <div>
                <Stars value={r.rating} />
                <strong style={{ marginLeft: 8 }}>{r.title}</strong>
                <div className="small muted">by {r.clientName} ({r.clientEmail}) about <Link href={`/admin/companies/${r.companyId}`}>{r.companyName}</Link> · {formatDate(r.createdAt)}</div>
              </div>
              <StatusBadge status={r.status} />
            </div>
            <p style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>
            {r.removalRequested && (
              <div className="notice" style={{ marginBottom: 12 }}>
                <strong>The company asked us to remove this review:</strong> {r.removalReason}
              </div>
            )}
            {r.reports.length > 0 && (
              <div className="notice" style={{ marginBottom: 12 }}>
                <strong>Reported by the company:</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{r.reports.map((x: any) => <li key={x.id}>{x.reason} <span className="small muted">({formatDate(x.createdAt)}{x.resolved ? ', resolved' : ''})</span></li>)}</ul>
              </div>
            )}
            <div className="actions">
              {r.status !== 'approved' && <ActionButton path={`/api/admin/reviews/${r.id}/status`} body={{ status: 'approved' }} label="Approve" className="btn btn-primary btn-sm" />}
              {r.status !== 'removed' && <ActionButton path={`/api/admin/reviews/${r.id}/status`} body={{ status: 'removed' }} label="Remove" confirm="Confirm remove" />}
              {r.status === 'approved' && (r.removalRequested || r.reports.some((x: any) => !x.resolved)) && <ActionButton path={`/api/admin/reviews/${r.id}/status`} body={{ status: 'approved' }} label="Keep review" />}
            </div>
          </article>
        ))}
        {d.reviews.length === 0 && <div className="empty"><h3>Nothing here</h3></div>}
      </div>
    </>
  );
}
