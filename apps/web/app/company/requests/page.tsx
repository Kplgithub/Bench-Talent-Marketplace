import '@/components/deal.css';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Empty, Icon } from '@/components/ui';
import { formatDate, formatINR } from '@/lib/format';
import { ShortlistStatus, type ShortlistRow } from './status';
import { ReplacementClaims, type ReplacementClaim } from './replacements';

export const metadata = { title: 'Shortlisted developers' };

export default async function ShortlistedPage() {
  const [data, rep] = await Promise.all([
    api<{ requests: ShortlistRow[]; unlockTotalPaise: number }>('/api/company/requests'),
    api<{ claims: ReplacementClaim[]; bench: { id: string; name: string; roleTitle: string }[] }>('/api/company/replacements'),
  ]);
  return (
    <>
      <div className="page-head"><div>
        <h1>Shortlisted developers</h1>
        <p>When a client shortlists one of your developers, it shows up here and we email you. The client&apos;s details stay hidden until you open the chat for {formatINR(data.unlockTotalPaise)}. We hold that amount: if the client hires, it is our fee; if the client does not hire, you get all of it back.</p>
      </div></div>
      <ReplacementClaims claims={rep.claims} bench={rep.bench} />
      {data.requests.length === 0 ? (
        <Empty title="No shortlists yet" text="When a client shortlists one of your developers, it shows up here." />
      ) : (
        <div className="sl-list">
          {data.requests.map((r) => (
            <Link key={r.id} href={r.status === 'approved' && r.threadId ? `/company/inbox/${r.threadId}` : `/company/requests/${r.id}`} className="sl-row card">
              <div className="sl-dev">
                <strong>{r.developerName}</strong>
                <span className="small muted">{r.roleTitle}</span>
              </div>
              <div className="sl-client">
                {r.clientName ? (
                  <><span className="small muted">Client</span><span>{r.clientName}{r.clientCompany ? `, ${r.clientCompany}` : ''}</span></>
                ) : (
                  <><span className="small muted">Client</span><span className="sl-hidden"><Icon name="lock" size={14} /> Hidden until you open the chat</span></>
                )}
              </div>
              <div className="sl-meta">
                <ShortlistStatus r={r} />
                <span className="tiny muted">Shortlisted {formatDate(r.createdAt)}</span>
              </div>
              <span className="sl-go">{r.status === 'approved' ? <>Open chat <Icon name="arrow" size={14} /></> : r.status === 'pending' ? <>View <Icon name="arrow" size={14} /></> : null}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
