'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { GUARANTEE } from '@benchhire/shared';
import '@/components/guarantee.css';
import { Icon } from '@/components/ui';
import { errorMessage, post } from '@/lib/client';
import { formatDate } from '@/lib/format';

export interface ReplacementClaim { id: string; status: 'open' | 'offered' | 'hired' | 'credit_used' | 'expired'; reasonLabel: string; note: string | null; createdAt: string; deadline: string; developerName: string; roleTitle: string; skills: string[]; replacementDeveloperName: string | null }

/** Replacement requests under the 48-hour guarantee: pick a developer from the bench and offer them. */
export function ReplacementClaims({ claims, bench }: { claims: ReplacementClaim[]; bench: { id: string; name: string; roleTitle: string }[] }) {
  if (claims.length === 0) return null;
  return (
    <section className="card" style={{ marginBottom: 20 }} aria-labelledby="rep-head">
      <h2 id="rep-head" style={{ fontSize: '1.2rem', marginTop: 0 }}><Icon name="shield" size={16} /> Replacement requests</h2>
      <p className="small muted">A client who hired through us can ask for a replacement within {GUARANTEE.windowDays} days. Offer a developer with similar skills within {GUARANTEE.replyHours} hours: their chat opens straight away and you do not pay for the shortlist.</p>
      <div style={{ display: 'grid', gap: 12 }}>
        {claims.map((c) => <ClaimRow key={c.id} c={c} bench={bench} />)}
      </div>
    </section>
  );
}

function ClaimRow({ c, bench }: { c: ReplacementClaim; bench: { id: string; name: string; roleTitle: string }[] }) {
  const router = useRouter();
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function offer() {
    setBusy(true); setError(null);
    try { const r = await post(`/api/company/replacements/${c.id}/offer`, { developerId: pick }); router.push(`/company/inbox/${r.threadId}`); router.refresh(); } catch (e) { setError(errorMessage(e)); setBusy(false); }
  }
  const choices = bench.filter((b) => b.name !== c.developerName);
  return (
    <div className="gt-claim" style={{ border: '1px solid var(--line)', borderRadius: 'var(--radius)', padding: 14 }} data-claim={c.id}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <strong>Replace {c.developerName}</strong>
        <span className={`badge ${c.status === 'open' ? 'badge-amber' : c.status === 'expired' ? 'badge-red' : 'badge-green'}`}>{c.status === 'open' ? `Reply by ${formatDate(c.deadline, true)}` : c.status === 'expired' ? 'Time passed' : c.status === 'hired' ? 'Replacement hired' : c.status === 'credit_used' ? 'Closed' : 'Offered'}</span>
      </div>
      <span className="small muted">{c.roleTitle}{c.skills.length ? ` · ${c.skills.slice(0, 5).join(', ')}` : ''}</span>
      <span className="small"><strong>Reason:</strong> {c.reasonLabel}{c.note ? ` · "${c.note}"` : ''}</span>
      {c.replacementDeveloperName && <span className="small">Offered: {c.replacementDeveloperName}</span>}
      {c.status === 'open' && (
        choices.length === 0 ? <span className="small">No other developer is listed on your bench. <Link href="/company/developers">List one</Link> to offer a replacement.</span> : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <label className="visually-hidden" htmlFor={`rep-${c.id}`}>Replacement developer</label>
            <select id={`rep-${c.id}`} className="select" value={pick} onChange={(e) => setPick(e.target.value)} style={{ flex: '1 1 220px' }}>
              <option value="">Pick a developer from your bench</option>
              {choices.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.roleTitle}</option>)}
            </select>
            <button type="button" className="btn btn-copper btn-sm" disabled={!pick || busy} onClick={offer}>{busy ? 'Offering...' : 'Offer as replacement'}</button>
          </div>
        )
      )}
      {error && <div className="form-error">{error}</div>}
    </div>
  );
}
