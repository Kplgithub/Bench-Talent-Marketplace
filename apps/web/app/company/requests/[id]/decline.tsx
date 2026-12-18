'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { errorMessage, post } from '@/lib/client';

export function DeclineShortlist({ id }: { id: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function go() {
    try { await post(`/api/company/requests/${id}/decline`); router.push('/company/requests'); router.refresh(); } catch (e) { setErr(errorMessage(e)); }
  }
  return (
    <div style={{ marginTop: 14 }}>
      {err && <div className="form-error">{err}</div>}
      {confirm ? (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="small">Decline this shortlist? The client is told the developer is not available.</span>
          <button className="btn btn-danger btn-sm" onClick={go}>Yes, decline</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      ) : <button className="btn btn-ghost btn-sm" onClick={() => setConfirm(true)}>Developer not available? Decline</button>}
    </div>
  );
}
