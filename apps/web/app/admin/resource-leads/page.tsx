import Link from 'next/link';
import { FREE_RESOURCES } from '@benchhire/shared';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';

const ROLE: Record<string, string> = { client: 'Hiring', company: 'IT company', other: 'Other' };

export default async function AdminResourceLeads({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const resource = FREE_RESOURCES.some((r) => r.slug === sp.resource) ? sp.resource! : '';
  const d = await api<any>(`/api/admin/resource-leads${resource ? `?resource=${resource}` : ''}`);
  const count = (slug: string) => d.counts.find((c: any) => c.resource === slug) ?? { leads: 0, downloads: 0, week: 0 };
  const title = (slug: string) => FREE_RESOURCES.find((r) => r.slug === slug)?.short ?? slug;
  return (
    <>
      <div className="page-head">
        <div><h1>Resource leads</h1><p>People who gave their work email to download a free resource from <a href="/resources" target="_blank" rel="noopener">/resources</a>.</p></div>
        <a href="/api/admin/resource-leads/export.csv" className="btn btn-ghost btn-sm">Download CSV</a>
      </div>
      <div className="kpi-grid">
        {FREE_RESOURCES.map((r) => {
          const c = count(r.slug);
          return (
            <div key={r.slug} className="kpi">
              <div className="k-label">{r.title}</div>
              <div className="k-value">{c.leads}</div>
              <div className="k-sub">{c.week} in the last 7 days · {c.downloads} downloads</div>
            </div>
          );
        })}
      </div>
      <div className="subtabs" style={{ margin: '18px 0 14px' }}>
        <Link href="/admin/resource-leads" className={!resource ? 'active' : ''}>All</Link>
        {FREE_RESOURCES.map((r) => <Link key={r.slug} href={`/admin/resource-leads?resource=${r.slug}`} className={resource === r.slug ? 'active' : ''}>{r.short}</Link>)}
      </div>
      <p className="list-count">{d.leads.length} lead{d.leads.length === 1 ? '' : 's'}</p>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Person</th><th>Company</th><th>I am</th><th>Resource</th><th>Downloads</th><th>Date</th></tr></thead>
          <tbody>
            {d.leads.map((l: any) => (
              <tr key={l.id}>
                <td><strong>{l.name}</strong><br /><a className="small" href={`mailto:${l.email}`}>{l.email}</a></td>
                <td>{l.company ?? '—'}</td>
                <td>{ROLE[l.role] ?? '—'}</td>
                <td>{title(l.resource)}</td>
                <td>{l.downloads}</td>
                <td>{formatDate(l.createdAt, true)}</td>
              </tr>
            ))}
            {d.leads.length === 0 && <tr><td colSpan={6} className="muted">No leads yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
