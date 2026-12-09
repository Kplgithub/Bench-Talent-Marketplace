import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { StatusBadge } from '@/components/ui';
import { ActionButton } from '@/components/admin/actions';
import { PlatformMark } from '@/components/review-badge';
import { RejectSource } from './reject';
import '@/components/company-pages.css';

export default async function AdminReviewSites({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const status = ['pending', 'verified', 'rejected', 'all'].includes(sp.status ?? '') ? sp.status! : 'pending';
  const d = await api<any>(`/api/admin/review-sources?status=${status}`);
  return (
    <>
      <div className="page-head"><div><h1>Review sites</h1><p>Companies add their Clutch, GoodFirms, Google and other review counts. Open the link, check the count and rating match, then verify. Only verified counts are added to the company&apos;s total.</p></div></div>
      <div className="list-search" style={{ marginBottom: 10 }}>
        <span className="small muted">Review counts are read automatically every night from the rating data on each profile page (Trustpilot through its API when a key is set). A new link counts only after you verify it here; after that its number updates by itself. Google is not read automatically, and neither is any site that blocks the check: verify those numbers here by hand.</span>
        <ActionButton path="/api/admin/review-sources/check-all" label="Check all now" className="btn btn-outline btn-sm" />
      </div>
      <div className="subtabs" style={{ marginBottom: 14 }}>
        {['pending', 'verified', 'rejected', 'all'].map((t) => <Link key={t} href={`/admin/review-sites?status=${t}`} className={status === t ? 'active' : ''}>{t}</Link>)}
      </div>
      <div className="stack">
        {d.sources.map((s: any) => (
          <article key={s.id} className="card review-admin">
            <div className="review-admin-head">
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <PlatformMark platform={s.platform} name={s.name} size={32} />
                <div>
                  <strong>{s.name}</strong> for <Link href={`/admin/companies/${s.companyId}`}>{s.companyName}</Link>
                  <div className="small muted">Sent {formatDate(s.submittedAt)}{s.verifiedAt ? ` · verified ${formatDate(s.verifiedAt)}` : ''}{s.stale ? ' · older than 90 days' : ''}</div>
                </div>
              </div>
              <StatusBadge status={s.status} />
            </div>
            <dl className="kv" style={{ margin: '12px 0' }}>
              <dt>Link</dt><dd style={{ wordBreak: 'break-all' }}><a href={s.url} target="_blank" rel="noopener noreferrer nofollow">{s.url}</a></dd>
              <dt>Reviews</dt><dd>{s.reviewCount}</dd>
              <dt>Rating</dt><dd>{s.rating.toFixed(1)}</dd>
              {s.companyWebsite && <><dt>Company website</dt><dd>{s.companyWebsite}</dd></>}
              {s.adminNote && <><dt>Note</dt><dd>{s.adminNote}</dd></>}
              <dt>Automatic check</dt><dd>{!s.autoCheckedAt ? 'Not checked yet' : s.autoStatus === 'ok' ? `OK on ${formatDate(s.autoCheckedAt)} (${s.autoMethod})` : <span style={{ color: 'var(--red)' }}>Check failed on {formatDate(s.autoCheckedAt)}: {s.autoError}</span>}</dd>
            </dl>
            <div className="actions">
              <ActionButton path={`/api/admin/review-sources/${s.id}/check`} label="Check now" />
              {s.status !== 'verified' && <ActionButton path={`/api/admin/review-sources/${s.id}/status`} body={{ status: 'verified' }} label="Verify" className="btn btn-primary btn-sm" />}
              {s.status !== 'rejected' && <RejectSource id={s.id} />}
            </div>
          </article>
        ))}
        {d.sources.length === 0 && <div className="empty"><h3>Nothing here</h3></div>}
      </div>
    </>
  );
}
