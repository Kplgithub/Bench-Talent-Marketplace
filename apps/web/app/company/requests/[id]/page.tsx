import '@/components/deal.css';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { apiOrNull } from '@/lib/api';
import { Icon } from '@/components/ui';
import { formatDate, formatINR } from '@/lib/format';
import { ShortlistStatus, type ShortlistRow } from '../status';
import { DeclineShortlist } from './decline';

export const metadata = { title: 'Shortlist' };

export default async function ShortlistDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await apiOrNull<{ request: ShortlistRow; unlockTotalPaise: number }>(`/api/company/requests/${id}`);
  if (!data) notFound();
  const r = data.request;
  if (r.status === 'approved' && r.threadId) redirect(`/company/inbox/${r.threadId}`);
  return (
    <>
      <div className="page-head"><div><h1>{r.developerName} was shortlisted</h1><p><Link href="/company/requests">All shortlisted developers</Link></p></div></div>
      <div className="sl-detail">
        <section className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Shortlist</h2>
          <dl className="kv">
            <dt>Developer</dt><dd><Link href={`/company/developers/${r.developerId}`}>{r.developerName}</Link>, {r.roleTitle}</dd>
            <dt>Shortlisted on</dt><dd>{formatDate(r.createdAt)}</dd>
            <dt>Client</dt><dd><span className="sl-hidden"><Icon name="lock" size={14} /> Hidden until you open the chat</span></dd>
            <dt>Status</dt><dd><ShortlistStatus r={r} /></dd>
          </dl>
          <p className="small muted" style={{ marginBottom: 0 }}>A client liked this profile and saved it. Open the chat to see who they are and to talk about the work.</p>
          {r.status === 'pending' && <DeclineShortlist id={r.id} />}
        </section>
        <aside className="sl-chat-locked card" aria-label="Chat with the client (locked)">
          <div className="sl-chat-head"><strong>Chat with the client</strong><span className="badge badge-amber"><Icon name="lock" size={12} /> Locked</span></div>
          <div className="sl-chat-fake" aria-hidden="true">
            <span className="b in" /><span className="b out" /><span className="b in short" /><span className="b out short" />
          </div>
          <div className="sl-chat-cover">
            <span className="sl-lock"><Icon name="lock" size={22} /></span>
            {r.status === 'pending' ? (
              <>
                <p><strong>Open this chat for {formatINR(data.unlockTotalPaise)}</strong></p>
                <p className="small muted">The amount is held. Hired: it is our fee. Not hired: full refund.</p>
                <Link href={`/company/requests/${r.id}/pay`} className="btn btn-copper">Unlock chat</Link>
              </>
            ) : <p className="small muted">This shortlist is closed.</p>}
          </div>
        </aside>
      </div>
    </>
  );
}
