'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, post } from '@/lib/client';

export function RejectVerification({ id, kind = 'companies' }: { id: string; kind?: 'companies' | 'developers' }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!open) return <button className="btn btn-outline btn-sm" onClick={() => setOpen(true)}>Reject</button>;
  return (
    <form style={{ display: 'flex', gap: 6, alignItems: 'center' }} onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { await post(`/api/admin/${kind}/${id}/verified`, { verified: false, note }); setOpen(false); router.refresh(); } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); } }}>
      <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason shown to the company" aria-label="Reason" required maxLength={500} style={{ padding: '6px 10px', minWidth: 220 }} />
      <button className="btn btn-danger btn-sm" disabled={busy}>Send rejection</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</button>
      {err && <span className="tiny" style={{ color: 'var(--red)' }}>{err}</span>}
    </form>
  );
}
