'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import '@/components/deal.css';
import { useState } from 'react';
import { DevCard, type DevSummary } from '@/components/cards';
import { RemoveShortlist } from './remove';

/** Shortlist cards with a tick box each; picking two to four opens the side-by-side comparison. */
export function ShortlistGrid({ developers }: { developers: (DevSummary & { detailStatus?: string; outcome?: string | null; threadId?: string | null })[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 4 ? p : [...p, id]));
  return (
    <>
      {picked.length > 0 && (
        <div className="compare-bar">
          <span>{picked.length} selected{picked.length < 2 ? ' · pick at least 2' : picked.length === 4 ? ' · maximum 4' : ''}</span>
          <button className="btn btn-primary btn-sm" disabled={picked.length < 2} onClick={() => router.push(`/client/compare?ids=${picked.join(',')}`)}>Compare side by side</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setPicked([])}>Clear</button>
        </div>
      )}
      <div className="grid grid-3">
        {developers.map((d) => (
          <div key={d.id} style={{ display: 'grid', gap: 8 }}>
            <DevCard d={d} />
            <div className="sl-state">
              <span className={`badge ${d.outcome === 'hired' ? 'badge-ink' : d.detailStatus === 'approved' ? 'badge-green' : d.detailStatus === 'declined' ? 'badge-red' : 'badge-amber'}`}>{d.outcome === 'hired' ? 'Hired' : d.outcome === 'not_hired' ? 'Not hiring' : d.outcome === 'hired_elsewhere' ? 'Hired by someone else' : d.detailStatus === 'approved' ? 'Chat open' : d.detailStatus === 'declined' ? 'Not available' : 'Waiting for the company to open chat'}</span>
              {d.threadId && <Link href={`/client/chats/${d.threadId}`} className="btn btn-primary btn-sm">Open chat</Link>}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <label className="checkbox small" style={{ margin: 0 }}><input type="checkbox" checked={picked.includes(d.id)} onChange={() => toggle(d.id)} disabled={!picked.includes(d.id) && picked.length >= 4} /> Compare</label>
              <RemoveShortlist developerId={d.id} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
