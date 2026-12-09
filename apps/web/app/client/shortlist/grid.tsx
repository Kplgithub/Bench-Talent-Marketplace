'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { DevCard, type DevSummary } from '@/components/cards';
import { RemoveShortlist } from './remove';

/** Shortlist cards with a tick box each; picking two to four opens the side-by-side comparison. */
export function ShortlistGrid({ developers }: { developers: (DevSummary & { detailStatus?: string })[] }) {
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
            <span className={`badge ${d.detailStatus === 'approved' ? 'badge-green' : d.detailStatus === 'declined' ? 'badge-red' : 'badge-amber'}`} style={{ justifySelf: 'start' }}>{d.detailStatus === 'approved' ? 'Company approved' : d.detailStatus === 'declined' ? 'Company declined' : 'Waiting for company'}</span>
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
