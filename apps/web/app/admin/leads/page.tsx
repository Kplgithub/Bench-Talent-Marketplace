import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate, formatINR } from '@/lib/format';
import { ActionButton } from '@/components/admin/actions';

export const metadata = { title: 'Requirement leads' };

const STATUSES = ['new', 'contacted', 'converted', 'closed'] as const;
const BADGE: Record<string, string> = { new: 'badge-copper', contacted: 'badge-amber', converted: 'badge-green', closed: '' };

/** Requirements posted from the website without an account. */
export default async function AdminLeads({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status as any) ? sp.status! : 'all';
  const d = await api<any>(`/api/admin/leads?status=${status}`);
  const site = process.env.PUBLIC_SITE_URL || 'http://localhost:3000';
  return (
    <>
      <div className="page-head"><div><h1>Requirement leads</h1><p>Companies that posted a requirement from the website without an account. They saw matching developers straight away and get an email when a new one is listed. {d.counts.new} new of {d.counts.total}.</p></div></div>
      <div className="subtabs" style={{ marginBottom: 14 }}>
        <Link href="/admin/leads" className={status === 'all' ? 'active' : ''}>all</Link>
        {STATUSES.map((s) => <Link key={s} href={`/admin/leads?status=${s}`} className={status === s ? 'active' : ''}>{s}</Link>)}
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Who</th><th>Needs</th><th>Budget / city</th><th>Matches</th><th>Posted</th><th>Status</th></tr></thead>
          <tbody>
            {d.leads.map((l: any) => (
              <tr key={l.id} data-lead={l.email}>
                <td>
                  <strong>{l.name}</strong>
                  <div className="small muted">{l.companyName}</div>
                  <div className="small"><a href={`mailto:${l.email}`}>{l.email}</a></div>
                  {l.hasAccount && <span className="badge badge-green" style={{ marginTop: 4 }}>Has account</span>}
                </td>
                <td style={{ maxWidth: 280 }}>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>{l.skills.map((s: string) => <span key={s} className="badge">{s}</span>)}</div>
                  <div className="small muted" style={{ marginTop: 4 }}>{l.minYears ? `${l.minYears}+ years` : 'Any experience'} · {l.engagement === 'both' ? 'Either' : l.engagement}</div>
                  {l.notes && <div className="small" style={{ marginTop: 4, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{l.notes}</div>}
                </td>
                <td className="small">{l.budgetPaise ? `${formatINR(l.budgetPaise)}/${l.budgetUnit === 'hour' ? 'hr' : 'mo'}` : 'No budget'}<div className="muted">{l.city || 'No city'}</div></td>
                <td className="small"><a href={`${site}/post-requirement/matches/${l.token}`} target="_blank" rel="noreferrer">{l.matchCount} at posting</a><div className="muted">Alerts {l.alerts ? 'on' : 'off'}</div></td>
                <td className="small">{formatDate(l.createdAt, true)}</td>
                <td>
                  <span className={`badge ${BADGE[l.status] ?? ''}`}>{l.status}</span>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
                    {STATUSES.filter((s) => s !== l.status).map((s) => <ActionButton key={s} path={`/api/admin/leads/${l.id}`} body={{ status: s }} label={`Mark ${s}`} className="btn btn-ghost btn-sm" />)}
                  </div>
                </td>
              </tr>
            ))}
            {d.leads.length === 0 && <tr><td colSpan={6}><div className="empty"><h3>No leads yet</h3><p>They appear here when someone posts a requirement from the website.</p></div></td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
