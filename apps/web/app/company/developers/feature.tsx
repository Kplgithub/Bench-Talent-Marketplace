'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, post } from '@/lib/client';
import { formatDate, formatINR } from '@/lib/format';
import { startCheckout } from '@/components/checkout';

/** Optional paid boost for one developer: it ranks above similar matches for the featured period. */
export function FeatureDeveloper({ id, pricePaise, days, until, canBuy }: { id: string; pricePaise: number; days: number; until: string | null; canBuy: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function buy() {
    setBusy(true); setMsg(null);
    try {
      const { order, checkout } = await post(`/api/company/developers/${id}/feature`);
      await startCheckout(order, checkout, `Featured developer, ${days} days`);
      setMsg({ ok: true, text: 'Payment received. This developer is now featured.' });
      router.refresh();
    } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); } finally { setBusy(false); }
  }
  if (pricePaise <= 0) return null;
  return (
    <section className="card" style={{ marginBottom: 20, borderColor: 'var(--copper)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Feature this developer <span className="badge badge-copper">Optional</span></h2>
          <p className="muted small" style={{ margin: '6px 0 0' }}>For {days} days this developer ranks above similar matches in search and shows a Featured label.</p>
          {until && <p className="small" style={{ margin: '6px 0 0', color: 'var(--green)' }}>Featured until {formatDate(until)}. Buying again extends it.</p>}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', fontWeight: 700 }}>{formatINR(pricePaise)}</div>
          <button className="btn btn-copper btn-sm" disabled={busy || !canBuy} onClick={buy}>{busy ? 'Opening payment…' : until ? `Extend ${days} days` : `Feature for ${days} days`}</button>
        </div>
      </div>
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'} style={{ marginTop: 12, marginBottom: 0 }}>{msg.text}</div>}
    </section>
  );
}
