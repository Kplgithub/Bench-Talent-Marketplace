import Link from 'next/link';
import { api } from '@/lib/api';
import { DevCard } from '@/components/cards';
import { Icon } from '@/components/ui';
import { formatDate, timeAgo } from '@/lib/format';

export default async function ClientHome() {
  const [me, shortlist, threads, asks] = await Promise.all([api<any>('/api/client/me'), api<any>('/api/client/shortlist'), api<any>('/api/chat/threads'), api<any>('/api/client/review-requests')]);
  const checkins = asks.requests.filter((r: any) => r.kind === 'checkin');
  const upcoming = me.counts.upcomingInterviews;
  return (
    <>
      <div className="page-head">
        <div><h1>Hello, {me.profile.name.split(' ')[0]}</h1><p>Your shortlist, conversations and interviews in one place.</p></div>
        <Link href="/search" className="btn btn-primary"><Icon name="search" size={16} /> Find developers</Link>
      </div>
      {checkins.map((r: any) => (
        <div className="card checkin-note" key={r.id}>
          <div>
            <h2>How is {r.developerName} doing?</h2>
            <p className="muted small">It has been 30 days since you hired {r.developerName} from {r.companyName}. A short review helps other clients choose well.</p>
          </div>
          <Link href={`/client/reviews#rr-${r.id}`} className="btn btn-primary">Write a review</Link>
        </div>
      ))}
      <div className="stat-grid">
        <div className="stat"><div className="value">{me.counts.shortlisted}</div><div className="label">Shortlisted</div></div>
        <div className="stat"><div className="value">{me.counts.threads}</div><div className="label">Conversations</div></div>
        <div className="stat"><div className="value">{me.counts.unread}</div><div className="label">Unread replies</div></div>
        <div className="stat"><div className="value">{upcoming}</div><div className="label">Upcoming interviews</div></div>
      </div>
      <div className="split" style={{ alignItems: 'flex-start' }}>
        <section>
          <h2 style={{ fontSize: '1.3rem' }}>Recent conversations</h2>
          {threads.threads.length === 0 ? (
            <div className="empty"><h3>No conversations yet</h3><p className="muted" style={{ margin: 0 }}>Open a developer profile and message the company to start one.</p></div>
          ) : (
            <div className="thread-list">
              {threads.threads.slice(0, 5).map((t: any) => (
                <Link key={t.id} href={`/client/chats/${t.id}`}>
                  <div className="t"><span>{t.developer.name} · {t.company.name}</span>{t.unread > 0 && <span className="count" style={{ background: 'var(--copper)', color: '#fff', fontSize: '0.72rem', padding: '2px 7px', borderRadius: 999 }}>{t.unread}</span>}</div>
                  <div className="p">{t.lastPreview || 'No messages yet'} · {timeAgo(t.lastMessageAt)}</div>
                </Link>
              ))}
            </div>
          )}
        </section>
        <section>
          <h2 style={{ fontSize: '1.3rem' }}>Shortlist</h2>
          {shortlist.developers.length === 0 ? (
            <div className="empty"><h3>Nothing shortlisted yet</h3><p className="muted" style={{ margin: 0 }}>Shortlist developers from any profile to compare them later.</p></div>
          ) : (
            <div className="grid" style={{ gap: 12 }}>{shortlist.developers.slice(0, 3).map((d: any) => <DevCard key={d.id} d={d} />)}</div>
          )}
        </section>
      </div>
    </>
  );
}
