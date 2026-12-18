'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { errorMessage, post, req } from '@/lib/client';
import { startCheckout } from '@/components/checkout';

export function PayButton({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function pay() {
    setBusy(true); setErr(null);
    try {
      const r = await post(`/api/company/requests/${id}/unlock`);
      if (r?.order) await startCheckout(r.order, r.checkout, 'Chat with a client (amount held)');
      const after = await req(`/api/company/requests/${id}`);
      router.push(after.request.threadId ? `/company/inbox/${after.request.threadId}` : '/company/requests');
      router.refresh();
    } catch (e) { setErr(errorMessage(e)); setBusy(false); }
  }
  return (
    <>
      {err && <div className="form-error">{err}</div>}
      <button className="btn btn-copper btn-block" onClick={pay} disabled={busy}>{busy ? 'Opening payment...' : label}</button>
    </>
  );
}
