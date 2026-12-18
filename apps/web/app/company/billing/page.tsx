import { api } from '@/lib/api';
import { formatDate, formatINR } from '@/lib/format';
import { StatusBadge, Empty } from '@/components/ui';
import Link from 'next/link';
import { InvoiceLink } from './buy';
import { BillingDetailsForm } from '@/components/billing-details-form';

export default async function CompanyBillingPage() {
  const [b, me] = await Promise.all([api<any>('/api/company/billing'), api<any>('/api/company/me')]);
  return (
    <>
      <div className="page-head">
        <div><h1>Billing</h1><p>Listing a developer is free. When a client shortlists one of your developers, you pay to open the chat with that client. We hold that amount: if the client hires, it is our fee; if the client does not hire, all of it goes back to the account you paid from.</p></div>
      </div>

      <div className="stat-row">
        <div className="stat card"><div className="label">On hold now</div><div className="value">{formatINR(b.holds.filter((h: any) => h.holdStatus === 'held').reduce((a: number, h: any) => a + (h.amountPaise ?? 0), 0))}</div><div className="sub">{b.holds.filter((h: any) => h.holdStatus === 'held').length} open shortlist chat(s)</div></div>
        <div className="stat card"><div className="label">Kept after hires</div><div className="value">{formatINR(b.holds.filter((h: any) => h.holdStatus === 'captured').reduce((a: number, h: any) => a + (h.amountPaise ?? 0), 0))}</div><div className="sub">not refundable</div></div>
        <div className="stat card"><div className="label">Refunded</div><div className="value">{formatINR(b.holds.filter((h: any) => h.holdStatus === 'refunded' || h.holdStatus === 'refund_pending').reduce((a: number, h: any) => a + (h.amountPaise ?? 0), 0))}</div><div className="sub">client did not hire</div></div>
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.3rem' }}>Amounts held for shortlists</h2>
        {b.holds.length === 0 ? <p className="muted">Nothing on hold. When you open a chat from <Link href="/company/requests">Shortlisted</Link>, the amount shows up here.</p> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Developer</th><th>Paid on</th><th>Amount</th><th>Where it is</th></tr></thead>
            <tbody>{b.holds.map((h: any) => <tr key={h.id}><td>{h.developerName}</td><td>{h.unlockedAt ? formatDate(h.unlockedAt) : '—'}</td><td>{formatINR(h.amountPaise ?? 0)}</td><td>{h.holdStatus === 'held' ? <span className="badge badge-amber">On hold · client deciding</span> : h.holdStatus === 'captured' ? <span className="badge badge-ink">Client hired · kept as fee</span> : h.holdStatus === 'refunded' ? <span className="badge badge-copper">Refunded to you</span> : <span className="badge badge-copper">Refund on the way</span>}</td></tr>)}</tbody>
          </table></div>
        )}
      </section>

      {b.activeListings.length > 0 && <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.3rem' }}>Active listings</h2>
        {b.activeListings.length === 0 ? <p className="muted">No developer is in a paid month right now. A month starts when you approve a client request.</p> : (
          <table className="table">
            <thead><tr><th>Developer</th><th>Listed on</th><th>Month ends</th><th>Paid</th></tr></thead>
            <tbody>{b.activeListings.map((s: any) => <tr key={s.id}><td>{s.developerName ?? '—'}</td><td>{formatDate(s.startsAt)}</td><td>{formatDate(s.endsAt)}</td><td>{formatINR(s.pricePaise)}</td></tr>)}</tbody>
          </table>
        )}
      </section>}

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.3rem' }}>Payments</h2>
        {b.orders.length === 0 ? <p className="muted">No payments yet.</p> : (
          <table className="table">
            <thead><tr><th>Date</th><th>Item</th><th>Amount</th><th>Status</th><th>Reference</th></tr></thead>
            <tbody>{b.orders.map((o: any) => <tr key={o.id}><td>{formatDate(o.paidAt ?? o.createdAt, true)}</td><td>{o.purpose === 'unlock' ? 'Shortlist chat (held)' : o.purpose === 'dev_featured' ? `Featured developer ${o.featuredDays} days` : o.purpose === 'verification' ? 'Company verification' : o.purpose === 'featured' ? `Featured ${o.featuredDays} days` : `${o.slots} slot${o.slots === 1 ? '' : 's'}`}</td><td>{formatINR(o.amountPaise)}</td><td><StatusBadge status={o.status} /></td><td className="small muted">{o.paymentId ?? o.razorpayOrderId}</td></tr>)}</tbody>
          </table>
        )}
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.3rem' }}>Invoices</h2>
        <p className="muted">A GST invoice is made for every payment. Download the PDF or get it by email.</p>
        {b.invoices.length === 0 ? <p className="muted">Invoices appear here after each successful payment.</p> : (
          <div className="table-wrap"><table className="table invoice-table">
            <thead><tr><th>Number</th><th>Date</th><th>Amount</th><th></th></tr></thead>
            <tbody>{b.invoices.map((i: any) => <tr key={i.id}><td className="inv-no">{i.number}</td><td className="inv-date">{formatDate(i.issuedAt)}</td><td className="inv-amt">{formatINR(i.amountPaise)}</td><td className="inv-act"><InvoiceLink id={i.id} /></td></tr>)}</tbody>
          </table></div>
        )}
      </section>

      <BillingDetailsForm path="/api/company/billing/details" initial={b.billingDetails} />

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.3rem' }}>Refunds</h2>
        {b.refunds.length === 0 ? <p className="muted">When a client does not hire after you opened the chat, the full refund shows up here.</p> : (
          <table className="table">
            <thead><tr><th>Developer</th><th>Why</th><th>Amount</th><th>Status</th><th>Processed</th></tr></thead>
            <tbody>{b.refunds.map((r: any) => <tr key={r.id}><td>{r.developerName ?? '—'}</td><td>{r.reason ?? `Listing ${formatDate(r.startsAt)} to ${formatDate(r.endsAt)}`}</td><td>{formatINR(r.amountPaise)} ({r.percent}%)</td><td><StatusBadge status={r.status} /></td><td>{r.processedAt ? formatDate(r.processedAt, true) : '—'}</td></tr>)}</tbody>
          </table>
        )}
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.3rem' }}>Ledger</h2>
        {b.ledger.length === 0 ? <Empty title="No entries yet" /> : (
          <table className="table">
            <thead><tr><th>Date</th><th>Type</th><th>Note</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
            <tbody>{b.ledger.map((l: any, i: number) => <tr key={i}><td>{formatDate(l.createdAt, true)}</td><td><StatusBadge status={l.kind} /></td><td>{l.note}</td><td style={{ textAlign: 'right', color: l.amountPaise < 0 ? 'var(--copper)' : 'inherit' }}>{l.amountPaise < 0 ? '−' : ''}{formatINR(Math.abs(l.amountPaise))}</td></tr>)}</tbody>
          </table>
        )}
      </section>
    </>
  );
}
