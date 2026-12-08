import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate, formatINR } from '@/lib/format';
import { Empty, StatusBadge } from '@/components/ui';

export default async function RequirementsPage() {
  const data = await api<any>('/api/client/requirements');
  return (
    <>
      <div className="page-head">
        <div><h1>My requirements</h1><p>Post what you need and let companies with matching developers send you proposals.</p></div>
        <Link href="/client/requirements/new" className="btn btn-primary">Post a requirement</Link>
      </div>
      {data.requirements.length === 0 ? (
        <Empty title="No requirements yet" text="Describe the role, skills, budget and start date once. Companies reply with specific developers." action={<Link href="/client/requirements/new" className="btn btn-primary">Post a requirement</Link>} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Requirement</th><th>Skills</th><th>Budget</th><th>Proposals</th><th>Status</th><th>Posted</th></tr></thead>
            <tbody>
              {data.requirements.map((r: any) => (
                <tr key={r.id}>
                  <td><Link href={`/client/requirements/${r.id}`}><strong>{r.title}</strong></Link><div className="tiny muted">{r.minYears}+ years · {r.engagement}{r.durationMonths ? ` · ${r.durationMonths} months` : ''}</div></td>
                  <td className="small">{r.skills.join(', ')}</td>
                  <td className="small">{r.budgetPaise ? `${formatINR(r.budgetPaise)} / ${r.budgetUnit}` : '—'}</td>
                  <td>{r.proposalCount}{r.newProposals > 0 && <span className="badge badge-copper" style={{ marginLeft: 6 }}>{r.newProposals} new</span>}</td>
                  <td><StatusBadge status={r.status === 'open' ? 'active' : 'closed'} /></td>
                  <td className="small muted">{formatDate(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
