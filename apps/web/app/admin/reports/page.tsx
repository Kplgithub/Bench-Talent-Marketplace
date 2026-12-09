import { api } from '@/lib/api';
import { formatDate, formatINR } from '@/lib/format';
import { LineChart, Stat } from '@/components/charts';
import { StatusBadge } from '@/components/ui';

const money = (p: number) => formatINR(p);

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams({ ...(sp.from ? { from: sp.from } : {}), ...(sp.to ? { to: sp.to } : {}) });
  const r = await api<any>(`/api/admin/reports?${qs}`);
  const s = r.summary;
  const exportUrl = (type: string) => `/api/admin/reports/export.csv?${new URLSearchParams({ type, ...Object.fromEntries(qs) })}`;
  const from = r.range.from.slice(0, 10), to = r.range.to.slice(0, 10);
  return (
    <>
      <div className="page-head"><div><h1>Reports</h1><p>Revenue, refunds and hiring for any period. Every table downloads as CSV for your accountant.</p></div></div>
      <form className="toolbar" action="/admin/reports">
        <label className="small muted" htmlFor="rp-from">From</label><input id="rp-from" type="date" name="from" className="input" defaultValue={from} />
        <label className="small muted" htmlFor="rp-to">To</label><input id="rp-to" type="date" name="to" className="input" defaultValue={to} />
        <button className="btn btn-outline btn-sm">Show</button>
        <span className="small muted" style={{ marginLeft: 'auto' }}>{formatDate(r.range.from)} to {formatDate(r.range.to)}</span>
      </form>
      <div className="stat-row" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <Stat label="Payments received" value={money(s.paidPaise)} sub={`${s.payments} payments`} />
        <Stat label="Refunded" value={money(s.refundedPaise)} sub={`${s.refunds} refunds`} />
        <Stat label="Net" value={money(s.netPaise)} />
        <Stat label="Hired" value={s.hired} sub={s.hireRate != null ? `${s.hireRate}% of ${s.slotsClosed} closed listings` : 'no listings closed'} />
        <Stat label="Offers" value={`${s.offersAccepted}/${s.offersSent}`} sub="accepted / sent" />
        <Stat label="Sign-ups" value={s.newClients + s.newCompanies} sub={`${s.newClients} clients, ${s.newCompanies} companies`} />
        <Stat label="Searches" value={s.searches} sub={`${s.jdSearches} by job description`} />
      </div>
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><h2 style={{ fontSize: '1.3rem', margin: 0 }}>Revenue by month</h2><a href={exportUrl('revenue')} className="btn btn-sm btn-ghost">Download CSV</a></div>
        {r.monthly.length === 0 ? <p className="muted">No payments in this period.</p> : (
          <>
            <LineChart labels={r.monthly.map((m: any) => m.month)} series={[{ name: 'Paid', values: r.monthly.map((m: any) => Math.round(m.paidPaise / 100)) }, { name: 'Refunded', values: r.monthly.map((m: any) => Math.round(m.refundedPaise / 100)) }]} formatValue={(v) => `₹${v.toLocaleString('en-IN')}`} />
            <div className="table-wrap" style={{ border: 'none', marginTop: 12 }}>
              <table className="table"><thead><tr><th>Month</th><th>Slots</th><th>Featured</th><th>Hire charges</th><th>Paid</th><th>Refunded</th><th>Net</th></tr></thead>
                <tbody>{r.monthly.map((m: any) => <tr key={m.month}><td>{m.month}</td><td>{money(m.slotsPaise)}</td><td>{money(m.featuredPaise)}</td><td>{money(m.hirePaise)}</td><td>{money(m.paidPaise)}</td><td>{money(m.refundedPaise)}</td><td><strong>{money(m.netPaise)}</strong></td></tr>)}</tbody>
              </table>
            </div>
          </>
        )}
      </section>
      <section className="card" style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><h2 style={{ fontSize: '1.3rem', margin: 0 }}>Payments ({r.payments.length})</h2><a href={exportUrl('payments')} className="btn btn-sm btn-ghost">Download CSV</a></div>
        <div className="table-wrap" style={{ border: 'none', marginTop: 12 }}>
          <table className="table"><thead><tr><th>Date</th><th>Who</th><th>For</th><th>Amount</th><th>Invoice</th><th>Reference</th></tr></thead>
            <tbody>{r.payments.slice(0, 200).map((p: any, i: number) => <tr key={i}><td className="small">{formatDate(p.paidAt, true)}</td><td>{p.companyName ?? p.clientName}</td><td className="small">{p.purpose === 'slots' ? `${p.slots} slot${p.slots === 1 ? '' : 's'}` : p.purpose}</td><td>{money(p.amountPaise)}</td><td className="small">{p.invoice ?? '—'}</td><td className="tiny muted">{p.paymentId}</td></tr>)}{r.payments.length === 0 && <tr><td colSpan={6} className="muted">None in this period.</td></tr>}</tbody>
          </table>
        </div>
      </section>
      <section className="card" style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><h2 style={{ fontSize: '1.3rem', margin: 0 }}>Refunds ({r.refunds.length})</h2><a href={exportUrl('refunds')} className="btn btn-sm btn-ghost">Download CSV</a></div>
        <div className="table-wrap" style={{ border: 'none', marginTop: 12 }}>
          <table className="table"><thead><tr><th>Created</th><th>Company</th><th>Developer</th><th>Amount</th><th>Status</th><th>Processed</th></tr></thead>
            <tbody>{r.refunds.slice(0, 200).map((x: any, i: number) => <tr key={i}><td className="small">{formatDate(x.createdAt)}</td><td>{x.companyName}</td><td>{x.developerName ?? '—'}</td><td>{money(x.amountPaise)} ({x.percent}%)</td><td><StatusBadge status={x.status} /></td><td className="small">{x.processedAt ? formatDate(x.processedAt, true) : '—'}</td></tr>)}{r.refunds.length === 0 && <tr><td colSpan={6} className="muted">None in this period.</td></tr>}</tbody>
          </table>
        </div>
      </section>
      <section className="card" style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><h2 style={{ fontSize: '1.3rem', margin: 0 }}>Hiring ({r.hiring.length} closed listings)</h2><a href={exportUrl('hiring')} className="btn btn-sm btn-ghost">Download CSV</a></div>
        <div className="table-wrap" style={{ border: 'none', marginTop: 12 }}>
          <table className="table"><thead><tr><th>Closed</th><th>Company</th><th>Developer</th><th>Outcome</th><th>Listing</th><th>Price</th></tr></thead>
            <tbody>{r.hiring.slice(0, 200).map((h: any, i: number) => <tr key={i}><td className="small">{formatDate(h.closedAt)}</td><td>{h.companyName}</td><td>{h.developerName ?? '—'}<div className="tiny muted">{h.roleTitle}</div></td><td><StatusBadge status={h.outcome} /></td><td className="small">{formatDate(h.startsAt)} to {formatDate(h.endsAt)}</td><td>{money(h.pricePaise)}</td></tr>)}{r.hiring.length === 0 && <tr><td colSpan={6} className="muted">No listings closed in this period.</td></tr>}</tbody>
          </table>
        </div>
      </section>
    </>
  );
}
