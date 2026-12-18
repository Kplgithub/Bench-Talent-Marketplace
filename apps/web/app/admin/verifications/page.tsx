import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { Empty, StatusBadge } from '@/components/ui';
import { ActionButton } from '@/components/admin/actions';
import { RejectVerification } from './reject';

export default async function VerificationsPage() {
  const d = await api<any>('/api/admin/verifications');
  const waiting = d.companies.filter((c: any) => c.verification.status === 'submitted');
  const rest = d.companies.filter((c: any) => c.verification.status !== 'submitted');
  const Row = ({ c }: { c: any }) => (
    <tr>
      <td><Link href={`/admin/companies/${c.id}`}><strong>{c.name}</strong></Link><div className="tiny muted">{c.location ?? ''} · {c.ownerEmail}</div></td>
      <td><StatusBadge status={c.verification.status === 'submitted' ? 'pending' : c.verification.status} /></td>
      <td className="small" style={{ whiteSpace: 'nowrap' }}>{c.verification.gstNumber || c.verification.cinNumber ? <>
        {c.verification.gstNumber && <div><span className="tiny muted">GST</span> <span className="mono-id">{c.verification.gstNumber}</span></div>}
        {c.verification.cinNumber && <div><span className="tiny muted">CIN</span> <span className="mono-id">{c.verification.cinNumber}</span></div>}
      </> : <span className="muted">Not given</span>}</td>
      <td className="small">{c.verification.hasDoc ? <a href={`/api/admin/companies/${c.id}/verification-doc`} target="_blank" rel="noopener">{c.verification.docName ?? 'Open document'}</a> : <span className="muted">No document</span>}{c.verification.note && <div className="tiny muted">{c.verification.note}</div>}</td>
      <td className="small muted">{c.verification.submittedAt ? formatDate(c.verification.submittedAt, true) : '—'}</td>
      <td><div className="actions">
        {!c.verified && <ActionButton path={`/api/admin/companies/${c.id}/verified`} body={{ verified: true }} label="Approve" className="btn btn-primary btn-sm" />}
        {!c.verified && c.verification.status === 'submitted' && <RejectVerification id={c.id} />}
        {c.verified && <ActionButton path={`/api/admin/companies/${c.id}/verified`} body={{ verified: false }} label="Remove badge" confirm="Confirm remove" />}
      </div></td>
    </tr>
  );
  return (
    <>
      <div className="page-head"><div><h1>Company verifications</h1><p>Match the GST number and CIN with the uploaded certificate (check them on the GST and MCA portals), then approve. Visitors never see the numbers, only which ones were checked. Approved companies get the Verified badge on their page and on every developer card.</p></div></div>
      <h2 style={{ fontSize: '1.2rem' }}>Waiting for review ({waiting.length})</h2>
      {waiting.length === 0 ? <Empty title="Nothing waiting" text="New uploads from companies appear here." /> : (
        <div className="table-wrap"><table className="table"><thead><tr><th>Company</th><th>Status</th><th>GST / CIN</th><th>Document</th><th>Submitted</th><th></th></tr></thead><tbody>{waiting.map((c: any) => <Row key={c.id} c={c} />)}</tbody></table></div>
      )}
      {rest.length > 0 && (
        <>
          <h2 style={{ fontSize: '1.2rem', marginTop: 28 }}>Verified and rejected</h2>
          <div className="table-wrap"><table className="table"><thead><tr><th>Company</th><th>Status</th><th>GST / CIN</th><th>Document</th><th>Submitted</th><th></th></tr></thead><tbody>{rest.map((c: any) => <Row key={c.id} c={c} />)}</tbody></table></div>
        </>
      )}
    </>
  );
}
