'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { GST_STATES, gstinStateCode } from '@benchhire/shared';
import { errorMessage, put } from '@/lib/client';

/** Buyer GST details for invoices (company Billing page and client Settings). All fields optional. */
export function BillingDetailsForm({ path, initial }: { path: string; initial: { gstin: string; billingAddress: string; billingState: string } }) {
  const router = useRouter();
  const [d, setD] = useState({ ...initial });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fromGstin = gstinStateCode(d.gstin.toUpperCase().replace(/\s+/g, ''));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const r = await put(path, d);
      setD({ gstin: r.gstin ?? '', billingAddress: r.billingAddress ?? '', billingState: r.billingState ?? '' });
      setMsg({ ok: true, text: 'Saved. New invoices will show these details.' });
      router.refresh();
    } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(false); }
  }
  return (
    <form className="card gst-form" onSubmit={save} style={{ marginTop: 20 }}>
      <h2 style={{ fontSize: '1.3rem' }}>GST details for invoices</h2>
      <p className="muted">Optional. Add your GSTIN to claim input tax credit. Invoices already issued do not change.</p>
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'} role="status">{msg.text}</div>}
      <div className="gst-grid">
        <div className="field">
          <label htmlFor="gst-in">GSTIN</label>
          <input id="gst-in" className="input" maxLength={15} placeholder="27ABCDE1234F1Z5" value={d.gstin} onChange={(e) => setD({ ...d, gstin: e.target.value.toUpperCase() })} style={{ textTransform: 'uppercase' }} />
        </div>
        <div className="field">
          <label htmlFor="gst-state">State</label>
          <select id="gst-state" className="input" value={fromGstin ?? d.billingState} disabled={!!fromGstin} onChange={(e) => setD({ ...d, billingState: e.target.value })}>
            <option value="">Select state</option>
            {GST_STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
          </select>
          {fromGstin && <span className="small muted">Taken from your GSTIN.</span>}
        </div>
      </div>
      <div className="field">
        <label htmlFor="gst-addr">Billing address</label>
        <textarea id="gst-addr" className="input" rows={2} maxLength={400} value={d.billingAddress} onChange={(e) => setD({ ...d, billingAddress: e.target.value })} />
      </div>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save GST details'}</button>
    </form>
  );
}
