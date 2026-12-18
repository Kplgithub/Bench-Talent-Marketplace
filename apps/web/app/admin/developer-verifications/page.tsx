import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { Empty, StatusBadge } from '@/components/ui';
import { ActionButton } from '@/components/admin/actions';
import { RejectVerification } from '../verifications/reject';

export const metadata = { title: 'Developer verifications' };

type Row = { id: string; name: string; roleTitle: string; companyId: string; companyName: string; status: string; idName: string | null; hasId: boolean; note: string | null; adminNote: string | null; submittedAt: string | null; verifiedAt: string | null; skillTest: { url: string; note: string | null } | null; introVideo: { kind: 'link' | 'file'; url: string } | null };

export default async function DeveloperVerificationsPage() {
  const d = await api<{ developers: Row[] }>('/api/admin/developer-verifications');
  const waiting = d.developers.filter((x) => x.status === 'submitted');
  const rest = d.developers.filter((x) => x.status !== 'submitted');
  const Table = ({ rows }: { rows: Row[] }) => (
    <div className="table-wrap"><table className="table">
      <thead><tr><th>Developer</th><th>Status</th><th>Photo ID</th><th>Skill test</th><th>Intro video</th><th>Sent</th><th></th></tr></thead>
      <tbody>{rows.map((x) => (
        <tr key={x.id} data-dev={x.id}>
          <td><Link href={`/admin/developers/${x.id}`}><strong>{x.name}</strong></Link><div className="tiny muted">{x.roleTitle} · <Link href={`/admin/companies/${x.companyId}`}>{x.companyName}</Link></div>{x.note && <div className="tiny muted">Note: {x.note}</div>}</td>
          <td><StatusBadge status={x.status === 'submitted' ? 'pending' : x.status} />{x.adminNote && <div className="tiny muted">{x.adminNote}</div>}</td>
          <td className="small">{x.hasId ? <a href={`/api/admin/developers/${x.id}/verification-id`} target="_blank" rel="noopener">{x.idName ?? 'Open ID'}</a> : <span className="muted">None</span>}</td>
          <td className="small">{x.skillTest ? <><a href={x.skillTest.url} target="_blank" rel="noopener noreferrer">Open result</a>{x.skillTest.note && <div className="tiny muted">{x.skillTest.note}</div>}</> : <span className="muted">None</span>}</td>
          <td className="small">{x.introVideo ? <a href={x.introVideo.url} target="_blank" rel="noopener noreferrer">{x.introVideo.kind === 'file' ? 'Play upload' : 'Open link'}</a> : <span className="muted">—</span>}</td>
          <td className="small muted">{x.submittedAt ? formatDate(x.submittedAt, true) : '—'}</td>
          <td><div className="actions">
            {x.status !== 'verified' && <ActionButton path={`/api/admin/developers/${x.id}/verified`} body={{ verified: true }} label="Approve" className="btn btn-primary btn-sm" />}
            {x.status === 'submitted' && <RejectVerification id={x.id} kind="developers" />}
            {x.status === 'verified' && <ActionButton path={`/api/admin/developers/${x.id}/verified`} body={{ verified: false }} label="Remove badge" confirm="Confirm remove" />}
          </div></td>
        </tr>
      ))}</tbody>
    </table></div>
  );
  return (
    <>
      <div className="page-head"><div><h1>Developer verifications</h1><p>Companies send a photo ID and a skill test for each developer. Check that the name on the ID matches the profile and that the skill test is real and recent, then approve. Approved developers get the Verified badge on their profile, search card and in search results.</p></div></div>
      <h2 style={{ fontSize: '1.2rem' }}>Waiting for review ({waiting.length})</h2>
      {waiting.length === 0 ? <Empty title="Nothing waiting" text="New requests from companies appear here." /> : <Table rows={waiting} />}
      {rest.length > 0 && (<><h2 style={{ fontSize: '1.2rem', marginTop: 28 }}>Verified and rejected</h2><Table rows={rest} /></>)}
    </>
  );
}
