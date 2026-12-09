'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, post } from '@/lib/client';

export function RejectSource({ id }: { id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!open) return <button className="btn btn-outline btn-sm" onClick={() => setOpen(true)}>Reject</button>;
  return (
    <form style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }} onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { await post(`/api/admin/review-sources/${id}/status`, { status: 'rejected', note }); setOpen(false); router.refresh(); } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); } }}>
      <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason shown to the company" required maxLength={500} aria-label="Reason" style={{ padding: '6px 10px', minWidth: 220 }} />
      <button className="btn btn-danger btn-sm" disabled={busy}>Reject</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</button>
      {err && <span className="tiny" style={{ color: 'var(--red)' }}>{err}</span>}
    </form>
  );
}
