import { api } from '@/lib/api';
import { formatDate, formatINR } from '@/lib/format';
import { StatusBadge, Empty } from '@/components/ui';
import { BuySlots, InvoiceLink } from './buy';
import { FeaturedListing } from './featured';

export default async function CompanyBillingPage() {
  const [b, me] = await Promise.all([api<any>('/api/company/billing'), api<any>('/api/company/me')]);
  return (
    <>
      <div className="page-head">
        <div><h1>Billing</h1><p>Listing a developer is free. You pay for a developer (one slot, {b.listingDays} days) when you approve a client's request. If the developer is not hired by the end of the month, {b.refundPercent}% comes back to you automatically.</p></div>
      </div>

      <div className="stat-row">
        <div className="stat card"><div className="label">Price per developer</div><div className="value">{formatINR(b.pricePerDeveloperPaise)}</div><div className="sub">per month{b.gstPercent ? ` + ${b.gstPercent}% GST` : ''}</div></div>
        <div className="stat card"><div className="label">Free slots</div><div className="value">{b.slots.available}</div><div className="sub">prepaid, used on your next approval</div></div>
        <div className="stat card"><div className="label">Active listings</div><div className="value">{b.slots.active}</div><div className="sub">developers in a paid month</div></div>
      </div>

      <BuySlots price={b.pricePerDeveloperPaise} gst={b.gstPercent} max={b.maxSlotsPerPurchase} mock={b.paymentsMock} />
      <FeaturedListing pricePaise={b.featured.pricePaise} days={b.featured.days} until={b.featured.until} active={b.featured.active} approved={me.company.status === 'approved'} />

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.3rem' }}>Active listings</h2>
        {b.activeListings.length === 0 ? <p className="muted">No developer is in a paid month right now. A month starts when you approve a client request.</p> : (
          <table className="table">
            <thead><tr><th>Developer</th><th>Listed on</th><th>Month ends</th><th>Paid</th></tr></thead>
            <tbody>{b.activeListings.map((s: any) => <tr key={s.id}><td>{s.developerName ?? '—'}</td><td>{formatDate(s.startsAt)}</td><td>{formatDate(s.endsAt)}</td><td>{formatINR(s.pricePaise)}</td></tr>)}</tbody>
          </table>
        )}
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.3rem' }}>Payments</h2>
        {b.orders.length === 0 ? <p className="muted">No payments yet.</p> : (
          <table className="table">
            <thead><tr><th>Date</th><th>Item</th><th>Amount</th><th>Status</th><th>Reference</th></tr></thead>
            <tbody>{b.orders.map((o: any) => <tr key={o.id}><td>{formatDate(o.paidAt ?? o.createdAt, true)}</td><td>{o.purpose === 'featured' ? `Featured ${o.featuredDays} days` : `${o.slots} slot${o.slots === 1 ? '' : 's'}`}</td><td>{formatINR(o.amountPaise)}</td><td><StatusBadge status={o.status} /></td><td className="small muted">{o.paymentId ?? o.razorpayOrderId}</td></tr>)}</tbody>
          </table>
        )}
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.3rem' }}>Invoices</h2>
        {b.invoices.length === 0 ? <p className="muted">Invoices appear here after each successful payment.</p> : (
          <table className="table">
            <thead><tr><th>Number</th><th>Date</th><th>Slots</th><th>Amount</th><th></th></tr></thead>
            <tbody>{b.invoices.map((i: any) => <tr key={i.id}><td>{i.number}</td><td>{formatDate(i.issuedAt)}</td><td>{i.slots}</td><td>{formatINR(i.amountPaise)}</td><td><InvoiceLink id={i.id} /></td></tr>)}</tbody>
          </table>
        )}
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.3rem' }}>Refunds</h2>
        {b.refunds.length === 0 ? <p className="muted">When a listed developer is not hired within the month, the {b.refundPercent}% refund shows up here.</p> : (
          <table className="table">
            <thead><tr><th>Developer</th><th>Listing month</th><th>Amount</th><th>Status</th><th>Processed</th></tr></thead>
            <tbody>{b.refunds.map((r: any) => <tr key={r.id}><td>{r.developerName ?? '—'}</td><td>{formatDate(r.startsAt)} to {formatDate(r.endsAt)}</td><td>{formatINR(r.amountPaise)} ({r.percent}%)</td><td><StatusBadge status={r.status} /></td><td>{r.processedAt ? formatDate(r.processedAt, true) : '—'}</td></tr>)}</tbody>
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
