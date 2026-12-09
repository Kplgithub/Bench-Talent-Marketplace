'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { errorMessage, post, req } from '@/lib/client';
import { formatDate, formatINR } from '@/lib/format';
import { startCheckout } from '@/components/checkout';

export function BuySlots({ price, gst, max, mock }: { price: number; gst: number; max: number; mock: boolean }) {
  const router = useRouter();
  const [slots, setSlots] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const subtotal = price * slots;
  const tax = Math.round((subtotal * gst) / 100);
  async function buy() {
    setBusy(true); setMsg(null);
    try {
      const { order, checkout } = await post('/api/company/billing/orders', { slots });
      await startCheckout(order, checkout, `${slots} developer slot${slots > 1 ? 's' : ''} for one month`);
      setMsg({ ok: true, text: `Payment received. ${slots} slot${slots > 1 ? 's are' : ' is'} ready to use.` });
      router.refresh();
    } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); } finally { setBusy(false); }
  }
  return (
    <section className="card" style={{ marginTop: 20 }}>
      <h2 style={{ fontSize: '1.3rem' }}>Prepay for developers</h2>
      <p className="muted">Optional. Each slot covers one developer for one month and is used when you approve a request. You can also pay at the moment you approve.</p>
      {mock && <div className="notice">Test mode: no payment gateway is connected, so payments complete instantly without a card.</div>}
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
      <div className="buy-row">
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="slots">Number of developers</label>
          <input id="slots" type="number" className="input" min={1} max={max} value={slots} onChange={(e) => setSlots(Math.max(1, Math.min(max, Number(e.target.value) || 1)))} style={{ maxWidth: 140 }} />
        </div>
        <div className="price-summary">
          <div><span>{slots} × {formatINR(price)}</span><strong>{formatINR(subtotal)}</strong></div>
          {gst > 0 && <div><span>GST {gst}%</span><strong>{formatINR(tax)}</strong></div>}
          <div className="total"><span>Total</span><strong>{formatINR(subtotal + tax)}</strong></div>
        </div>
        <button className="btn btn-primary" disabled={busy} onClick={buy}>{busy ? 'Opening payment…' : `Pay ${formatINR(subtotal + tax)}`}</button>
      </div>
    </section>
  );
}

export function InvoiceLink({ id, admin }: { id: string; admin?: boolean }) {
  const [inv, setInv] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function open() {
    setBusy(true);
    try { const r = await req(`${admin ? '/api/admin' : '/api/company'}/billing/invoices/${id}`); setInv(r.invoice); } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <>
      <button className="btn btn-ghost btn-sm" onClick={open} disabled={busy}>View</button>{err && <span className="small" style={{ color: 'var(--red)' }}> {err}</span>}
      {inv && (
        <div className="modal-backdrop" onClick={() => setInv(null)}>
          <div className="modal invoice" onClick={(e) => e.stopPropagation()}>
            <div className="invoice-head">
              <div><div className="eyebrow">Invoice</div><h2 style={{ margin: 0 }}>{inv.number}</h2></div>
              <button className="btn btn-ghost btn-sm" onClick={() => setInv(null)}>Close</button>
            </div>
            <div className="invoice-meta">
              <div><span className="label">Issued</span>{formatDate(inv.issuedAt)}</div>
              <div><span className="label">Paid</span>{inv.paidAt ? formatDate(inv.paidAt, true) : '—'}</div>
              <div><span className="label">Payment reference</span>{inv.paymentId ?? '—'}</div>
              <div><span className="label">Billed to</span>{inv.billedTo?.name ?? ''}<br /><span className="small muted">{inv.billedTo?.email ?? ''}</span></div>
            </div>
            <table className="table">
              <thead><tr><th>Item</th><th>Qty</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
              <tbody>
                {(inv.lines ?? []).map((l: any, i: number) => (
                  <tr key={i}><td>{l.description}</td><td>{l.quantity}</td><td style={{ textAlign: 'right' }}>{formatINR(l.totalPaise)}</td></tr>
                ))}
                {inv.taxPaise ? <tr><td colSpan={2}>GST</td><td style={{ textAlign: 'right' }}>{formatINR(inv.taxPaise)}</td></tr> : null}
                <tr><td colSpan={2}><strong>Total</strong></td><td style={{ textAlign: 'right' }}><strong>{formatINR(inv.amountPaise)}</strong></td></tr>
              </tbody>
            </table>
            <div style={{ marginTop: 16, display: 'flex', gap: 8 }}><button className="btn btn-outline btn-sm" onClick={() => window.print()}>Print / save as PDF</button></div>
          </div>
        </div>
      )}
    </>
  );
}
