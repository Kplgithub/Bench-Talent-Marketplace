import Link from 'next/link';
import { api } from '@/lib/api';
import { Empty, Icon, StatusBadge } from '@/components/ui';
import { formatDate, formatExperience } from '@/lib/format';
import { DevRowActions, BulkUpload, FindByPeid } from './actions';

export default async function DevelopersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  if (sp.status) params.set('status', sp.status);
  if (sp.q) params.set('q', sp.q);
  const [data, me] = await Promise.all([api<any>(`/api/company/developers?${params}`), api<any>('/api/company/me')]);
  const approved = me.company.status === 'approved';
  return (
    <>
      <div className="page-head">
        <div><h1>Developers</h1><p>{data.slots.available} free slot{data.slots.available === 1 ? '' : 's'}, {data.slots.active} active listing{data.slots.active === 1 ? '' : 's'}. <Link href="/company/billing">Buy more slots</Link></p></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <BulkUpload />
          <Link href="/company/developers/new" className="btn btn-primary"><Icon name="users" size={16} /> Add developer</Link>
        </div>
      </div>
      <div className="toolbar">
        <form method="get" action="/company/developers" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input className="input" name="q" defaultValue={sp.q ?? ''} placeholder="Name, role, PEID or ID" aria-label="Search developers" />
          <select className="select" name="status" defaultValue={sp.status ?? ''} aria-label="Status">
            <option value="">All</option>
            <option value="listed">Listed</option>
            <option value="draft">Not listed</option>
            <option value="hidden">Hidden</option>
            <option value="hired">Hired</option>
          </select>
          <button className="btn btn-outline" type="submit">Filter</button>
        </form>
        <FindByPeid />
      </div>
      {data.developers.length === 0 ? (
        <Empty title="No developers here yet" text="Add a developer by hand, fetch one from PEID, or upload a spreadsheet." action={<Link href="/company/developers/new" className="btn btn-primary">Add developer</Link>} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Developer</th><th>Role</th><th>Experience</th><th>Status</th><th>Listing</th><th className="dev-score-col">Profile</th><th></th></tr></thead>
            <tbody>
              {data.developers.map((d: any) => (
                <tr key={d.id}>
                  <td><Link href={`/company/developers/${d.id}`} style={{ fontWeight: 600, color: 'var(--ink)' }}>{d.name}</Link><div className="tiny muted">{d.platformId}{d.peid ? ` · ${d.peid}` : ' · no PEID'}</div>{d.profileScore ? <ScoreBadge score={d.profileScore.score} className="dev-score-inline" /> : null}</td>
                  <td>{d.roleTitle}</td>
                  <td>{formatExperience(d.expMonths)}</td>
                  <td><StatusBadge status={d.status} /></td>
                  <td className="small muted">{d.listing ? `Ends ${formatDate(d.listing.endsAt)}` : d.status === 'hired' ? `Hired ${formatDate(d.hiredAt)}` : '—'}</td>
                  <td className="dev-score-col">{d.profileScore ? <ScoreBadge score={d.profileScore.score} /> : null}</td>
                  <td><DevRowActions dev={d} approved={approved} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function ScoreBadge({ score, className = '' }: { score: number; className?: string }) {
  return <span className={`badge ${score >= 100 ? 'badge-green' : 'badge-amber'} ${className}`.trim()} title="Profile score">{score}% complete</span>;
}
