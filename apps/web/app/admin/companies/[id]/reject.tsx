'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { errorMessage, post } from '@/lib/client';

export function RejectForm({ id }: { id: string }) {
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    try { await post(`/api/admin/companies/${id}/status`, { status: 'rejected', reason }); router.refresh(); } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
  }
  return (
    <form className="card" onSubmit={submit} style={{ marginBottom: 20 }}>
      <h2 style={{ fontSize: '1.1rem' }}>Reject this company</h2>
      <p className="small muted">The reason is emailed to the company so they can fix the problem and ask again.</p>
      {err && <div className="form-error">{err}</div>}
      <div className="field"><label htmlFor="reason">Reason</label><textarea id="reason" className="input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} required minLength={5} /></div>
      <button className="btn btn-outline" disabled={busy}>Reject and email the reason</button>
    </form>
  );
}
