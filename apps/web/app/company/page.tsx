import Link from 'next/link';
import { api } from '@/lib/api';
import { Icon, StatusBadge } from '@/components/ui';
import { companyRoleCan } from '@benchhire/shared';
import { formatDate, formatINR, timeAgo } from '@/lib/format';

export default async function CompanyHome() {
  const [me, billing, threads] = await Promise.all([api<any>('/api/company/me'), api<any>('/api/company/billing'), api<any>('/api/chat/threads')]);
  const c = me.company;
  const s = me.stats30 ?? { profileViews: 0, searchMatches: 0, shortlisted: 0, shortlistedTotal: 0 };
  const endingSoon = billing.activeListings.filter((l: any) => new Date(l.endsAt).getTime() - Date.now() < 7 * 86400000);
  return (
    <>
      <div className="page-head">
        <div><h1>{c.name}</h1><p>Status: <StatusBadge status={c.status} />{c.verified && <span className="badge badge-ink" style={{ marginLeft: 6 }}><Icon name="shield" size={12} /> Verified</span>}</p></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href="/company/developers/new" className="btn btn-primary"><Icon name="users" size={16} /> Add developer</Link>
          <Link href="/company/billing" className="btn btn-outline"><Icon name="card" size={16} /> Buy slots</Link>
        </div>
      </div>
      <section className="dash-30" aria-labelledby="dash-30-h">
        <div className="dash-30-head">
          <h2 id="dash-30-h">Last 30 days</h2>
          <Link href="/company/analytics" className="small">Full analytics</Link>
        </div>
        <div className="stat-grid dash-30-grid">
          <div className="stat" data-stat="views"><div className="value">{s.profileViews}</div><div className="label">Profile views</div><div className="sub">clients who opened a profile</div></div>
          <div className="stat" data-stat="shortlisted"><div className="value">{s.shortlisted}</div><div className="label">Times shortlisted</div><div className="sub">{s.shortlistedTotal} on client shortlists now</div></div>
          <div className="stat" data-stat="matches"><div className="value">{s.searchMatches}</div><div className="label">Search matches</div><div className="sub">your developers listed in a search</div></div>
        </div>
      </section>
      <div className="stat-grid">
        <div className="stat"><div className="value">{me.developers.listed}</div><div className="label">Listed developers</div></div>
        <div className="stat"><div className="value">{me.slots.available}</div><div className="label">Free slots</div></div>
        <div className="stat"><div className="value">{me.unreadThreads}</div><div className="label">Chats waiting for a reply</div></div>
        <div className="stat"><div className="value">{c.ratingAvg > 0 ? c.ratingAvg.toFixed(1) : 'New'}</div><div className="label">{c.reviewCount} review{c.reviewCount === 1 ? '' : 's'}</div></div>
      </div>
      <div className="split" style={{ alignItems: 'flex-start' }}>
        <div>
          <section className="card" style={{ marginBottom: 18 }}>
            <h2 style={{ fontSize: '1.2rem' }}>Profile completeness</h2>
            <div className="meter" style={{ margin: '8px 0' }}><span style={{ width: `${c.completeness}%` }} /></div>
            <p className="small muted" style={{ margin: 0 }}>{c.completeness}% complete. A fuller profile ranks your developers higher.{companyRoleCan(me.memberRole, 'profile') && <> <Link href="/company/profile">Edit profile</Link></>}</p>
          </section>
          <section className="card">
            <h2 style={{ fontSize: '1.2rem' }}>Listings ending soon</h2>
            {endingSoon.length === 0 ? <p className="muted small" style={{ margin: 0 }}>No listings end in the next 7 days.</p> : (
              <ul className="timeline">{endingSoon.map((l: any) => <li key={l.id}><div className="t">{l.developerName}</div><div className="s">Ends {formatDate(l.endsAt)}. Mark as hired before then if a client has taken them, otherwise {billing.refundPercent}% of {formatINR(l.pricePaise)} is refunded automatically.</div></li>)}</ul>
            )}
          </section>
        </div>
        <section>
          <h2 style={{ fontSize: '1.2rem' }}>Recent client chats</h2>
          {threads.threads.length === 0 ? <div className="empty"><h3>No chats yet</h3><p className="muted" style={{ margin: 0 }}>Clients message you from your developers' profiles.</p></div> : (
            <div className="thread-list">
              {threads.threads.slice(0, 6).map((t: any) => (
                <Link key={t.id} href={`/company/inbox/${t.id}`}>
                  <div className="t"><span>{t.client.name}{t.client.companyName ? `, ${t.client.companyName}` : ''} · {t.developer.name}</span>{t.unread > 0 && <span className="count" style={{ background: 'var(--copper)', color: '#fff', fontSize: '0.72rem', padding: '2px 7px', borderRadius: 999 }}>{t.unread}</span>}</div>
                  <div className="p">{t.lastPreview || 'No messages yet'} · {timeAgo(t.lastMessageAt)}</div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
