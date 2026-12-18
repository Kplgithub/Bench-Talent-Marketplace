import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate, formatINR } from '@/lib/format';
import { StatusBadge } from '@/components/ui';
import { BarChart, Donut, LineChart, RankBars } from '@/components/admin/charts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayLabel = (iso: string) => { const [, m, d] = iso.split('-'); return `${Number(d)} ${MONTHS[Number(m) - 1]}`; };
const monthLabel = (ym: string) => { const [y, m] = ym.split('-'); return `${MONTHS[Number(m) - 1]} ${y.slice(2)}`; };
const rupees = (paise: number) => formatINR(paise);

function Delta({ now, prev }: { now: number; prev: number }) {
  if (!prev && !now) return <span className="delta flat">no change</span>;
  if (!prev) return <span className="delta up">new this month</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  if (pct === 0) return <span className="delta flat">same as before</span>;
  return <span className={`delta ${pct > 0 ? 'up' : 'down'}`}>{pct > 0 ? '▲' : '▼'} {Math.abs(pct)}%</span>;
}

const TODO: Record<string, { label: string; href: (id: string) => string }> = {
  company: { label: 'Company to approve', href: (id) => `/admin/companies/${id}` },
  verification: { label: 'Verification document', href: () => '/admin/verifications' },
  review_site: { label: 'Review site to verify', href: () => '/admin/review-sites' },
  review: { label: 'Client review to moderate', href: () => '/admin/reviews?status=pending' },
  refund: { label: 'Failed refund', href: () => '/admin/billing' },
};

export default async function AdminDashboard() {
  const [d, ch] = await Promise.all([api<any>('/api/admin/dashboard'), api<any>('/api/admin/dashboard/charts')]);
  const c = d.counts;
  const g = ch.growth;
  const kpis = [
    { label: 'Companies', value: c.companies, href: '/admin/companies', g: g.companies, sub: `${c.pending_companies} waiting` },
    { label: 'Developers', value: c.developers, href: '/admin/developers', g: g.developers, sub: `${c.listed_developers} listed` },
    { label: 'Clients', value: c.clients, href: '/admin/clients', g: g.clients, sub: 'registered' },
    { label: 'Chats', value: c.chats, href: '/admin/chats/all', g: g.chats, sub: `${c.reported_chats} reported` },
    { label: 'Searches', value: c.searches, g: g.searches, sub: `${c.searches_7d} in 7 days` },
    { label: 'Payments', value: formatINR(c.revenue_paise), href: '/admin/billing', g: g.revenue, sub: `${formatINR(c.refunded_paise)} refunded` },
  ];
  const signups = ch.signups.map((r: any) => ({ ...r, dayLabel: dayLabel(r.day) }));
  const searches = ch.searches.map((r: any) => ({ ...r, dayLabel: dayLabel(r.day) }));
  const money = ch.money.map((r: any) => ({ ...r, monthLabel: monthLabel(r.month) }));
  const anySignups = signups.some((r: any) => r.companies || r.developers || r.clients);
  const anySearches = searches.some((r: any) => r.searches);
  const anyMoney = money.some((r: any) => r.payments || r.refunds);
  const cs = ch.companyStatus;
  const ds = ch.developerStatus;
  return (
    <>
      <div className="page-head"><div><h1>Dashboard</h1><p>Everything happening on the platform. Arrows compare the last 30 days with the 30 days before.</p></div></div>

      <div className="kpi-grid">
        {kpis.map((k) => {
          const inner = <><div className="k-label">{k.label}</div><div className="k-value">{k.value}</div><div className="k-sub"><Delta now={k.g.last30} prev={k.g.prev30} /> · {k.sub}</div></>;
          return k.href ? <Link key={k.label} href={k.href} className="kpi">{inner}</Link> : <div key={k.label} className="kpi">{inner}</div>;
        })}
      </div>

      <div className="dash-grid">
        <div className="stack">
          <section className="panel" aria-labelledby="ch-signups">
            <div className="panel-head"><h2 id="ch-signups">Sign-ups per day</h2><span className="muted">Last 30 days</span></div>
            {anySignups
              ? <LineChart rows={signups} xKey="day" series={[{ key: 'companies', label: 'Companies', color: 'var(--viz-1)' }, { key: 'developers', label: 'Developers', color: 'var(--viz-2)' }, { key: 'clients', label: 'Clients', color: 'var(--viz-3)' }]} />
              : <div className="viz-empty">No sign-ups in the last 30 days.</div>}
          </section>
          <section className="panel" aria-labelledby="ch-search">
            <div className="panel-head"><h2 id="ch-search">Searches per day</h2><span className="muted">Last 30 days · {g.searches.last30} total</span></div>
            {anySearches
              ? <BarChart rows={searches} xKey="day" xLabel="Day" series={[{ key: 'searches', label: 'Searches', color: 'var(--viz-1)' }]} height={180} />
              : <div className="viz-empty">No searches in the last 30 days.</div>}
          </section>
          <section className="panel" aria-labelledby="ch-money">
            <div className="panel-head"><h2 id="ch-money">Payments and refunds per month</h2><span className="muted">Last 12 months</span></div>
            {anyMoney
              ? <BarChart rows={money} xKey="month" series={[{ key: 'payments', label: 'Payments', color: 'var(--viz-1)' }, { key: 'refunds', label: 'Refunds', color: 'var(--viz-2)' }]} unit="rupees" />
              : <div className="viz-empty">No payments yet.</div>}
          </section>
        </div>

        <div className="stack">
          <section className="panel" aria-labelledby="todo-h">
            <div className="panel-head"><h2 id="todo-h">Needs your action</h2><span className="muted">{ch.todo.length} item{ch.todo.length === 1 ? '' : 's'}</span></div>
            {ch.todo.length ? (
              <ul className="todo">
                {ch.todo.map((t: any) => (
                  <li key={t.kind + t.id}>
                    <div><span className="todo-kind">{TODO[t.kind]?.label ?? t.kind}</span><Link href={TODO[t.kind]?.href(t.id) ?? '/admin'}>{t.title}</Link></div>
                    <span className="tiny muted">{formatDate(t.at)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="muted small">Nothing is waiting. All caught up.</p>}
          </section>
          <section className="panel" aria-labelledby="ch-co">
            <div className="panel-head"><h2 id="ch-co">Companies by status</h2><Link href="/admin/companies" className="small">Open</Link></div>
            <Donut label="Companies by status" parts={[
              { key: 'approved', label: 'Approved', value: cs.approved ?? 0, color: 'var(--green)' },
              { key: 'pending', label: 'Pending', value: cs.pending ?? 0, color: 'var(--amber)' },
              { key: 'rejected', label: 'Rejected', value: cs.rejected ?? 0, color: 'var(--red)' },
              { key: 'suspended', label: 'Suspended', value: cs.suspended ?? 0, color: 'var(--muted-2)' },
            ]} />
          </section>
          <section className="panel" aria-labelledby="ch-dev">
            <div className="panel-head"><h2 id="ch-dev">Developers by status</h2><Link href="/admin/developers" className="small">Open</Link></div>
            <Donut label="Developers by status" parts={[
              { key: 'listed', label: 'Listed', value: ds.listed ?? 0, color: 'var(--green)' },
              { key: 'hired', label: 'Hired', value: ds.hired ?? 0, color: 'var(--viz-1)' },
              { key: 'hidden', label: 'Hidden', value: ds.hidden ?? 0, color: 'var(--amber)' },
              { key: 'draft', label: 'Draft', value: ds.draft ?? 0, color: 'var(--muted-2)' },
            ]} />
          </section>
          <section className="panel" aria-labelledby="ch-top">
            <div className="panel-head"><h2 id="ch-top">Top searches</h2><span className="muted">Last 30 days</span></div>
            <RankBars items={ch.topSearches.map((t: any) => ({ label: t.query, value: t.count }))} color="var(--viz-1)" empty="No searches in the last 30 days." />
          </section>
        </div>
      </div>

      <div className="detail-grid" style={{ marginTop: 16 }}>
        <section className="panel">
          <div className="panel-head"><h2>Recent sign-ups</h2><Link href="/admin/clients" className="small">All clients</Link></div>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="table">
              <thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Joined</th></tr></thead>
              <tbody>
                {d.recentSignups.map((u: any) => (
                  <tr key={u.id}><td>{u.name}<br /><span className="small muted">{u.companyName ?? u.email}</span></td><td>{u.role}</td><td>{u.companyStatus ? <StatusBadge status={u.companyStatus} /> : '—'}</td><td>{formatDate(u.createdAt)}</td></tr>
                ))}
                {d.recentSignups.length === 0 && <tr><td colSpan={4} className="muted">No sign-ups yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Recent payments</h2><Link href="/admin/billing" className="small">All payments</Link></div>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="table">
              <thead><tr><th>Company</th><th>Slots</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {ch.recentPayments.map((p: any) => (
                  <tr key={p.id}><td><Link href={`/admin/companies/${p.companyId}`}>{p.companyName}</Link></td><td>{p.slots}</td><td>{rupees(p.amountPaise)}</td><td><StatusBadge status={p.status} /></td><td>{formatDate(p.at)}</td></tr>
                ))}
                {ch.recentPayments.length === 0 && <tr><td colSpan={5} className="muted">No payments yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
