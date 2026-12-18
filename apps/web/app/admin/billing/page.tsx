import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate, formatINR } from '@/lib/format';
import { StatusBadge } from '@/components/ui';
import { ActionButton } from '@/components/admin/actions';
import { InvoiceLink } from '@/app/company/billing/buy';
import { BillingSettingsForm } from './settings-form';
import { InvoiceSettingsForm } from './invoice-settings-form';

export default async function AdminBilling() {
  const d = await api<any>('/api/admin/billing');
  return (
    <>
      <div className="page-head"><div><h1>Plans & payments</h1><p>One price for every developer, per month. Change it here and every company sees the new price at once.</p></div><ActionButton path="/api/admin/billing/run-jobs" label="Run month-end check now" /></div>
      <BillingSettingsForm settings={d.settings} />
      <InvoiceSettingsForm settings={d.invoiceSettings} />

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.2rem' }}>Slots by company</h2>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table className="table">
            <thead><tr><th>Company</th><th>Status</th><th>Free</th><th>Active</th><th>Total bought</th><th>Paid</th><th>Refunded</th></tr></thead>
            <tbody>
              {d.companies.map((c: any) => <tr key={c.id}><td><Link href={`/admin/companies/${c.id}`}>{c.name}</Link></td><td><StatusBadge status={c.status} /></td><td>{c.available}</td><td>{c.active}</td><td>{c.totalSlots}</td><td>{formatINR(c.paidPaise)}</td><td>{formatINR(c.refundedPaise)}</td></tr>)}
              {d.companies.length === 0 && <tr><td colSpan={7} className="muted">No company has bought slots yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.2rem' }}>Payments</h2>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table className="table">
            <thead><tr><th>Date</th><th>Who</th><th>For</th><th>Amount</th><th>Status</th><th>Reference</th><th>Invoice</th></tr></thead>
            <tbody>
              {d.payments.map((p: any) => <tr key={p.id}><td>{formatDate(p.paidAt ?? p.createdAt, true)}</td><td>{p.companyName ?? p.clientName}</td><td>{p.purpose === 'slots' ? `${p.slots} slot(s)` : 'Hire charge'}</td><td>{formatINR(p.amountPaise)}</td><td><StatusBadge status={p.status} /></td><td className="small muted">{p.paymentId ?? p.razorpayOrderId}</td><td>{p.invoiceId ? <span>{p.invoiceNumber} <InvoiceLink id={p.invoiceId} admin /></span> : '—'}</td></tr>)}
              {d.payments.length === 0 && <tr><td colSpan={7} className="muted">No payments yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.2rem' }}>Refunds</h2>
        <p className="small muted">Created automatically when a listing month ends without a hire. Failed refunds can be retried after fixing the gateway problem.</p>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table className="table">
            <thead><tr><th>Created</th><th>Company</th><th>Developer</th><th>Amount</th><th>Status</th><th>Gateway ref</th><th>Processed</th><th></th></tr></thead>
            <tbody>
              {d.refunds.map((r: any) => <tr key={r.id}><td>{formatDate(r.createdAt, true)}</td><td>{r.companyName}</td><td>{r.developerName ?? '—'}</td><td>{formatINR(r.amountPaise)} ({r.percent}%)</td><td><StatusBadge status={r.status} />{r.lastError && <div className="small" style={{ color: 'var(--red)' }}>{r.lastError}</div>}</td><td className="small muted">{r.razorpayRefundId ?? '—'}</td><td>{r.processedAt ? formatDate(r.processedAt, true) : '—'}</td><td>{r.status === 'failed' && <ActionButton path={`/api/admin/billing/refunds/${r.id}/retry`} label="Retry" />}</td></tr>)}
              {d.refunds.length === 0 && <tr><td colSpan={8} className="muted">No refunds yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
