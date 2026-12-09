'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, errorMessage, post } from '@/lib/client';
import { formatINR } from '@/lib/format';
import { startCheckout } from '@/components/checkout';

export function RequestActions({ id, totalPaise, slotsAvailable }: { id: string; totalPaise: number; slotsAvailable: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function approve() {
    setBusy(true); setErr(null);
    try {
      try {
        await post(`/api/company/requests/${id}/approve`);
      } catch (e) {
        if (e instanceof ApiError && e.code === 'payment_required') {
          const { order, checkout } = await post('/api/company/billing/orders', { slots: 1 });
          await startCheckout(order, checkout, 'One developer for one month');
          await post(`/api/company/requests/${id}/approve`);
        } else throw e;
      }
      router.refresh();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  async function decline() {
    setBusy(true); setErr(null);
    try { await post(`/api/company/requests/${id}/decline`); router.refresh(); } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <div style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
      <button className="btn btn-primary btn-sm" onClick={approve} disabled={busy}>{slotsAvailable > 0 ? 'Approve' : `Pay ${formatINR(totalPaise)} and approve`}</button>
      <button className="btn btn-outline btn-sm" onClick={decline} disabled={busy}>Decline</button>
      {err && <div className="small" style={{ color: 'var(--red)', width: '100%' }}>{err}</div>}
    </div>
  );
}
