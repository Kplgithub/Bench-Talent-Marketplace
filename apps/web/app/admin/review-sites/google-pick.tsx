'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, post } from '@/lib/client';

interface Listing { id: string; name: string; address: string | null; website: string | null; count: number; rating: number; websiteMatches: boolean }

/** Lets the admin pick the company's own Google listing once; later checks read that listing. */
export function GooglePick({ id, chosen }: { id: string; chosen: string | null }) {
  const router = useRouter();
  const [list, setList] = useState<Listing[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function load() {
    setBusy(true); setErr(null);
    try {
      const r = await fetch(`/api/admin/review-sources/${id}/google-listings`, { credentials: 'include' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Could not load listings');
      setList(d.listings);
    } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
  }
  async function pick(placeId: string | null) {
    setBusy(true); setErr(null);
    try { await post(`/api/admin/review-sources/${id}/google-listing`, { placeId }); setList(null); router.refresh(); } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
  }
  if (!list) {
    return (
      <>
        <button className="btn btn-outline btn-sm" onClick={load} disabled={busy}>{busy ? 'Loading...' : chosen ? 'Change Google listing' : 'Pick Google listing'}</button>
        {err && <span className="tiny" style={{ color: 'var(--red)' }}>{err}</span>}
      </>
    );
  }
  return (
    <div className="gpick">
      <p className="small muted">Pick this company&apos;s own listing. Later checks read only that listing.</p>
      {list.length === 0 && <p className="small">Google found no listing for this name.</p>}
      <ul>
        {list.map((l) => (
          <li key={l.id} className={l.id === chosen ? 'on' : ''}>
            <div>
              <strong>{l.name}</strong> · {l.count} reviews{l.rating ? `, ${l.rating.toFixed(1)}` : ''}
              <div className="tiny muted">{l.address ?? 'No address'} · {l.website ?? 'no website'}{l.websiteMatches ? ' · website matches' : ''}</div>
            </div>
            <button className="btn btn-primary btn-sm" disabled={busy || l.id === chosen} onClick={() => pick(l.id)}>{l.id === chosen ? 'Chosen' : 'Use this'}</button>
          </li>
        ))}
      </ul>
      <div className="actions">
        {chosen && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => pick(null)}>Clear choice</button>}
        <button className="btn btn-ghost btn-sm" onClick={() => setList(null)}>Close</button>
      </div>
      {err && <p className="tiny" style={{ color: 'var(--red)' }}>{err}</p>}
    </div>
  );
}
