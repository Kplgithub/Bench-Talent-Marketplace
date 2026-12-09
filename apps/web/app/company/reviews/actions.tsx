'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, post } from '@/lib/client';

/** One row per hired developer and client who talked to the company. */
export function AskForReview({ developerId, clientUserId, label }: { developerId: string; clientUserId: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function ask() {
    setBusy(true); setError(null);
    try { await post('/api/company/review-requests', { developerId, clientUserId }); router.refresh(); } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  return (
    <>
      <button className="btn btn-primary btn-sm" onClick={ask} disabled={busy}>{busy ? 'Sending...' : label}</button>
      {error && <span className="form-error" style={{ marginLeft: 8 }}>{error}</span>}
    </>
  );
}

/** Shown only for reviews of 3 stars or less. Our team checks the request and decides. */
export function RequestRemoval({ reviewId }: { reviewId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await post(`/api/company/reviews/${reviewId}/request-removal`, { reason }); router.refresh(); } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  if (!open) return <button className="btn btn-outline btn-sm" onClick={() => setOpen(true)}>Ask the team to remove this review</button>;
  return (
    <form onSubmit={send} style={{ marginTop: 10 }}>
      {error && <div className="form-error">{error}</div>}
      <label className="small" htmlFor={`rm-${reviewId}`}>Why should this review be removed?</label>
      <textarea id={`rm-${reviewId}`} className="textarea" rows={3} required minLength={5} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="actions" style={{ marginTop: 8 }}>
        <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Sending...' : 'Send to the team'}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}
