'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, post } from '@/lib/client';
import { formatDate, formatINR } from '@/lib/format';
import { startCheckout } from '@/components/checkout';

export function FeaturedListing({ pricePaise, days, until, active, approved }: { pricePaise: number; days: number; until: string | null; active: boolean; approved: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function buy() {
    setBusy(true); setMsg(null);
    try {
      const { order, checkout } = await post('/api/company/billing/featured');
      await startCheckout(order, checkout, `Featured listing for ${days} days`);
      setMsg({ ok: true, text: 'Payment received. Your company is now featured.' });
      router.refresh();
    } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); } finally { setBusy(false); }
  }
  return (
    <section className="card" style={{ marginTop: 20, borderColor: 'var(--copper)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Featured listing <span className="badge badge-copper">Optional</span></h2>
          <p className="muted" style={{ margin: '6px 0 0' }}>For {days} days your company and all its developers move above companies with a similar match in search results, and get a Featured label.</p>
          {active && until && <p className="small" style={{ margin: '6px 0 0', color: 'var(--green)' }}>Active until {formatDate(until)}. Buying again extends it.</p>}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 700, color: 'var(--ink)' }}>{formatINR(pricePaise)}</div>
          <button className="btn btn-copper" disabled={busy || !approved} onClick={buy}>{busy ? 'Opening payment…' : active ? `Extend ${days} days` : `Get featured for ${days} days`}</button>
        </div>
      </div>
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'} style={{ marginTop: 12, marginBottom: 0 }}>{msg.text}</div>}
    </section>
  );
}
