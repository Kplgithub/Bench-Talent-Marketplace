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

type InvoiceScope = 'company' | 'client' | 'admin';
const INVOICE_BASE: Record<InvoiceScope, string> = { company: '/api/company/billing/invoices', client: '/api/client/invoices', admin: '/api/admin/billing/invoices' };

/** View popup, PDF download and "Email me" for one invoice. */
export function InvoiceLink({ id, admin, scope }: { id: string; admin?: boolean; scope?: InvoiceScope }) {
  const sc: InvoiceScope = scope ?? (admin ? 'admin' : 'company');
  const base = `${INVOICE_BASE[sc]}/${id}`;
  const [inv, setInv] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function open() {
    setBusy(true); setMsg(null);
    try { const r = await req(base); setInv(r.invoice); } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); } finally { setBusy(false); }
  }
  async function email() {
    setBusy(true); setMsg(null);
    try { const r = await post(`${base}/email`); setMsg({ ok: true, text: `Sent to ${r.sentTo}` }); } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); } finally { setBusy(false); }
  }
  const pct = (n: number) => `${Number(n ?? 0)}%`;
  return (
    <>
      <span className="invoice-actions">
        <button className="btn btn-ghost btn-sm" onClick={open} disabled={busy}>View</button>
        <a className="btn btn-outline btn-sm" href={`${base}/pdf`} download>PDF</a>
        {sc !== 'admin' && <button className="btn btn-ghost btn-sm" onClick={email} disabled={busy}>Email me</button>}
      </span>
      {msg && !inv && <span className="small" role="status" style={{ display: 'block', color: msg.ok ? 'var(--green)' : 'var(--red)' }}>{msg.text}</span>}
      {inv && (
        <div className="modal-backdrop" onClick={() => setInv(null)}>
          <div className="modal invoice" role="dialog" aria-label={`Invoice ${inv.number}`} onClick={(e) => e.stopPropagation()}>
            <div className="invoice-head">
              <div><div className="eyebrow">{inv.seller?.gstin ? 'Tax invoice' : 'Invoice'}</div><h2 style={{ margin: 0 }}>{inv.number}</h2></div>
              <button className="btn btn-ghost btn-sm" onClick={() => setInv(null)}>Close</button>
            </div>
            <div className="invoice-meta">
              <div><span className="label">Issued</span>{formatDate(inv.issuedAt)}</div>
              <div><span className="label">Paid</span>{inv.paidAt ? formatDate(inv.paidAt, true) : '—'}</div>
              <div><span className="label">From</span>{inv.seller?.name}{inv.seller?.gstin && <><br /><span className="small muted">GSTIN {inv.seller.gstin}</span></>}</div>
              <div><span className="label">Billed to</span>{inv.billedTo?.name ?? ''}<br /><span className="small muted">{inv.billedTo?.gstin ? `GSTIN ${inv.billedTo.gstin}` : inv.billedTo?.email ?? ''}</span></div>
              <div><span className="label">Place of supply</span>{inv.placeOfSupply || '—'}</div>
              <div><span className="label">Payment reference</span>{inv.paymentId ?? '—'}</div>
            </div>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Item</th><th>SAC</th><th>Qty</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
              <tbody>
                {(inv.lines ?? []).map((l: any, i: number) => (
                  <tr key={i}><td>{l.description}</td><td>{inv.sacCode}</td><td>{l.quantity}</td><td style={{ textAlign: 'right' }}>{formatINR(l.totalPaise)}</td></tr>
                ))}
                <tr><td colSpan={3}>Taxable value</td><td style={{ textAlign: 'right' }}>{formatINR(inv.subtotalPaise)}</td></tr>
                {inv.supply === 'intra' ? (
                  <>
                    <tr><td colSpan={3}>CGST {pct(inv.gstPercent / 2)}</td><td style={{ textAlign: 'right' }}>{formatINR(inv.cgstPaise)}</td></tr>
                    <tr><td colSpan={3}>SGST {pct(inv.gstPercent / 2)}</td><td style={{ textAlign: 'right' }}>{formatINR(inv.sgstPaise)}</td></tr>
                  </>
                ) : <tr><td colSpan={3}>IGST {pct(inv.gstPercent)}</td><td style={{ textAlign: 'right' }}>{formatINR(inv.igstPaise)}</td></tr>}
                <tr><td colSpan={3}><strong>Total paid</strong></td><td style={{ textAlign: 'right' }}><strong>{formatINR(inv.amountPaise)}</strong></td></tr>
              </tbody>
            </table></div>
            {msg && <div className={msg.ok ? 'form-success' : 'form-error'} style={{ marginTop: 12 }}>{msg.text}</div>}
            <div className="invoice-actions" style={{ marginTop: 16 }}>
              <a className="btn btn-primary btn-sm" href={`${base}/pdf`} download>Download PDF</a>
              {sc !== 'admin' && <button className="btn btn-outline btn-sm" onClick={email} disabled={busy}>{busy ? 'Sending…' : 'Email me the PDF'}</button>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
