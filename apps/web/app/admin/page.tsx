import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate, formatINR } from '@/lib/format';
import { StatusBadge } from '@/components/ui';

export default async function AdminDashboard() {
  const d = await api<any>('/api/admin/dashboard');
  const c = d.counts;
  const tiles = [
    { label: 'Companies', value: c.companies, sub: `${c.pending_companies} waiting for approval`, href: '/admin/companies?status=pending' },
    { label: 'Developers', value: c.developers, sub: `${c.listed_developers} listed right now`, href: '/admin/developers' },
    { label: 'Clients', value: c.clients, sub: 'registered', href: '/admin/clients' },
    { label: 'Chats', value: c.chats, sub: `${c.reported_chats} reported`, href: '/admin/chats' },
    { label: 'Searches', value: c.searches, sub: `${c.searches_7d} in the last 7 days` },
    { label: 'Reviews waiting', value: c.pending_reviews, sub: 'for moderation', href: '/admin/reviews?status=pending' },
    { label: 'Payments received', value: formatINR(c.revenue_paise), sub: `${formatINR(c.refunded_paise)} refunded`, href: '/admin/billing' },
    { label: 'Failed refunds', value: c.failed_refunds, sub: 'need a retry', href: '/admin/billing' },
  ];
  return (
    <>
      <div className="page-head"><div><h1>Dashboard</h1><p>What is happening on the platform.</p></div></div>
      <div className="stat-grid">
        {tiles.map((t) => {
          const inner = <><div className="value">{t.value}</div><div className="label">{t.label}</div><div className="sub">{t.sub}</div></>;
          return t.href ? <Link key={t.label} href={t.href} className="stat link">{inner}</Link> : <div key={t.label} className="stat">{inner}</div>;
        })}
      </div>
      <section className="card">
        <h2 style={{ fontSize: '1.3rem' }}>Recent sign-ups</h2>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table className="table">
            <thead><tr><th>Name</th><th>Role</th><th>Company</th><th>Status</th><th>Joined</th></tr></thead>
            <tbody>
              {d.recentSignups.map((u: any) => (
                <tr key={u.id}><td>{u.name}<br /><span className="small muted">{u.email}</span></td><td>{u.role}</td><td>{u.companyName ?? '—'}</td><td>{u.companyStatus ? <StatusBadge status={u.companyStatus} /> : '—'}</td><td>{formatDate(u.createdAt)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
