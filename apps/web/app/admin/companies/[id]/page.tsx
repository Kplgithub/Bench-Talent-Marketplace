import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiOrNull } from '@/lib/api';
import { formatDate, formatExperience, formatINR } from '@/lib/format';
import { Breadcrumbs, StatusBadge } from '@/components/ui';
import { ActionButton } from '@/components/admin/actions';
import { RejectForm } from './reject';

export default async function AdminCompanyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await apiOrNull<any>(`/api/admin/companies/${id}`);
  if (!d) notFound();
  const c = d.company;
  return (
    <>
      <Breadcrumbs items={[{ label: 'Companies', href: '/admin/companies' }, { label: c.name }]} />
      <div className="page-head">
        <div><h1>{c.name} <StatusBadge status={c.status} />{c.verified && <span className="badge badge-ink" style={{ marginLeft: 6 }}>verified</span>}</h1><p>{c.location ?? ''}{c.website ? ` · ${c.website}` : ''} · joined {formatDate(c.createdAt)}</p></div>
        <div className="actions">
          {c.status !== 'approved' && <ActionButton path={`/api/admin/companies/${c.id}/status`} body={{ status: 'approved' }} label="Approve" className="btn btn-primary btn-sm" />}
          {c.status === 'approved' && <ActionButton path={`/api/admin/companies/${c.id}/status`} body={{ status: 'suspended' }} label="Suspend" confirm="Confirm suspend" />}
          {c.status === 'suspended' && <ActionButton path={`/api/admin/companies/${c.id}/status`} body={{ status: 'approved' }} label="Lift suspension" />}
          <ActionButton path={`/api/admin/companies/${c.id}/verified`} body={{ verified: !c.verified }} label={c.verified ? 'Remove verified mark' : 'Mark verified'} />
          {c.featuredUntil && new Date(c.featuredUntil) > new Date() ? <ActionButton path={`/api/admin/companies/${c.id}/featured`} body={{ days: 0 }} label={`Featured until ${formatDate(c.featuredUntil)}: end it`} confirm="Confirm end" /> : <ActionButton path={`/api/admin/companies/${c.id}/featured`} body={{ days: 30 }} label="Feature for 30 days (free)" />}
          {c.status === 'approved' && <Link href={`/companies/${c.slug}`} className="btn btn-ghost btn-sm" target="_blank">Public page</Link>}
        </div>
      </div>
      {c.status === 'pending' && <RejectForm id={c.id} />}
      <div className="grid-2">
        <section className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Details</h2>
          <dl className="dl">
            <dt>Contact person</dt><dd>{c.contactPerson}</dd>
            <dt>Work email</dt><dd>{c.workEmail}</dd>
            <dt>Login email</dt><dd>{c.ownerEmail}</dd>
            <dt>Phone</dt><dd>{c.phone}</dd>
            <dt>LinkedIn</dt><dd>{c.linkedinUrl ?? '—'}</dd>
            <dt>Team size</dt><dd>{c.teamSize ?? '—'}</dd>
            <dt>Years in business</dt><dd>{c.yearsInBusiness ?? '—'}</dd>
            <dt>Technologies</dt><dd>{(c.technologies ?? []).join(', ') || '—'}</dd>
            <dt>Profile completeness</dt><dd>{c.completeness}%</dd>
            <dt>Rating</dt><dd>{c.ratingAvg > 0 ? `${c.ratingAvg.toFixed(1)} (${c.reviewCount})` : 'No reviews'}</dd>
            <dt>Strength score</dt><dd>{c.strength}</dd>
            <dt>Verification</dt><dd>{c.verification.status}{c.verification.hasDoc && <> · <a href={`/api/admin/companies/${c.id}/verification-doc`} target="_blank" rel="noopener">{c.verification.docName ?? 'document'}</a></>}{c.verification.note ? <div className="tiny muted">{c.verification.note}</div> : null}</dd>
          </dl>
          {c.about && <p style={{ whiteSpace: 'pre-wrap' }}>{c.about}</p>}
        </section>
        <section className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Slots and payments</h2>
          <div className="stat-row" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
            <div className="stat"><div className="value">{d.slots.available}</div><div className="label">free</div></div>
            <div className="stat"><div className="value">{d.slots.active}</div><div className="label">active</div></div>
            <div className="stat"><div className="value">{d.slots.total}</div><div className="label">bought in total</div></div>
          </div>
          {d.payments.length > 0 && (
            <table className="table" style={{ marginTop: 14 }}>
              <thead><tr><th>Date</th><th>Slots</th><th>Amount</th><th>Status</th><th>Invoice</th></tr></thead>
              <tbody>{d.payments.map((p: any) => <tr key={p.id}><td>{formatDate(p.paidAt ?? p.createdAt)}</td><td>{p.slots}</td><td>{formatINR(p.amountPaise)}</td><td><StatusBadge status={p.status} /></td><td>{p.invoiceNumber ?? '—'}</td></tr>)}</tbody>
            </table>
          )}
        </section>
      </div>
      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.2rem' }}>Developers ({d.developers.length})</h2>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table className="table">
            <thead><tr><th>Name</th><th>PEID</th><th>Role</th><th>Experience</th><th>Status</th><th>Listed until</th><th>Actions</th></tr></thead>
            <tbody>
              {d.developers.map((x: any) => (
                <tr key={x.id}>
                  <td>{x.name}<br /><span className="small muted">{x.email ?? ''}{x.mobile ? ` · ${x.mobile}` : ''}</span></td>
                  <td>{x.peid ?? <span className="muted">none</span>}</td><td>{x.roleTitle}</td><td>{formatExperience(x.expMonths)}</td>
                  <td><StatusBadge status={x.status} /></td><td>{x.listing ? formatDate(x.listing.endsAt) : '—'}</td>
                  <td><div className="actions">
                    <ActionButton path={`/api/admin/developers/${x.id}/verified`} body={{ verified: !x.verified }} label={x.verified ? 'Unverify' : 'Verify'} />
                    {x.status === 'listed' && <ActionButton path={`/api/admin/developers/${x.id}/status`} body={{ status: 'hidden' }} label="Hide" />}
                    {x.status === 'hidden' && x.listing && <ActionButton path={`/api/admin/developers/${x.id}/status`} body={{ status: 'listed' }} label="Show again" />}
                    <ActionButton path={`/api/admin/developers/${x.id}/status`} body={{ status: 'removed' }} label="Remove" confirm="Confirm remove" />
                  </div></td>
                </tr>
              ))}
              {d.developers.length === 0 && <tr><td colSpan={7} className="muted">No developers added yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
