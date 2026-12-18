import { formatINR } from '@/lib/format';

export interface ShortlistRow {
  id: string; status: 'pending' | 'approved' | 'declined'; createdAt: string; unlockedAt: string | null;
  holdStatus: 'none' | 'held' | 'captured' | 'refund_pending' | 'refunded'; amountPaise: number | null; outcome: null | 'hired' | 'not_hired' | 'hired_elsewhere';
  developerId: string; developerName: string; roleTitle: string; developerStatus: string; clientName: string | null; clientCompany: string | null; threadId: string | null;
}

/** One line that says where a shortlist stands, including what happened to the held amount. */
export function ShortlistStatus({ r }: { r: ShortlistRow }) {
  if (r.status === 'pending') return <span className="badge badge-amber">Chat locked · pay to open</span>;
  if (r.status === 'declined') return <span className="badge badge-grey">{r.outcome === 'hired_elsewhere' ? 'Closed · developer hired' : 'Declined'}</span>;
  const amt = r.amountPaise ? formatINR(r.amountPaise) : '';
  if (r.outcome === 'hired') return <span className="badge badge-ink">Hired{amt ? ` · ${amt} kept by us` : ''}</span>;
  if (r.outcome === 'not_hired' || r.outcome === 'hired_elsewhere') {
    const label = r.outcome === 'not_hired' ? 'Not hired' : 'Hired by another client';
    return <span className="badge badge-copper">{label}{amt ? ` · ${amt} ${r.holdStatus === 'refunded' ? 'refunded' : 'refund on the way'}` : ''}</span>;
  }
  return <span className="badge badge-green">Chat open{amt ? ` · ${amt} on hold` : ''}</span>;
}
