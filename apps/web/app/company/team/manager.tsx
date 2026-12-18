'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { COMPANY_ROLE_DESCRIPTIONS, COMPANY_ROLE_LABELS, normalizeCompanyRole, type CompanyRole } from '@benchhire/shared';
import { StatusBadge } from '@/components/ui';
import { del, errorMessage, post, put } from '@/lib/client';
import { formatDate } from '@/lib/format';

interface Member { id: string; name: string; email: string; status: string; role: string; invitePending: boolean; lastLoginAt: string | null; joinedAt: string }

const ASSIGNABLE: CompanyRole[] = ['manager', 'hr'];

export function TeamManager({ members }: { members: Member[] }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<CompanyRole>('hr');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function run(fn: () => Promise<unknown>, ok?: string) {
    setBusy(true); setMsg(null);
    try { await fn(); if (ok) setMsg({ ok: true, text: ok }); router.refresh(); return true; } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); return false; } finally { setBusy(false); }
  }
  async function invite(e: React.FormEvent) {
    e.preventDefault();
    if (await run(() => post('/api/company/team', { name, email, role }), `Invite sent to ${email}.`)) { setName(''); setEmail(''); }
  }
  function remove(m: Member) {
    if (!confirm(`Remove ${m.name} from the team? Their login stops working.`)) return;
    run(() => del(`/api/company/team/${m.id}`), `${m.name} was removed.`);
  }
  return (
    <div className="stack">
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'} role="status">{msg.text}</div>}
      <form className="card" onSubmit={invite}>
        <h2 style={{ fontSize: '1.15rem' }}>Invite a team member</h2>
        <div className="form-row">
          <div className="field"><label htmlFor="tm-name">Name</label><input id="tm-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} /></div>
          <div className="field"><label htmlFor="tm-email">Work email</label><input id="tm-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          <div className="field"><label htmlFor="tm-role">Role</label>
            <select id="tm-role" className="input" value={role} onChange={(e) => setRole(e.target.value as CompanyRole)}>
              {ASSIGNABLE.map((r) => <option key={r} value={r}>{COMPANY_ROLE_LABELS[r]}</option>)}
            </select>
          </div>
        </div>
        <p className="small muted" style={{ marginTop: 0 }}>{COMPANY_ROLE_DESCRIPTIONS[role]}</p>
        <button className="btn btn-primary" disabled={busy || members.length >= 10}>{busy ? 'Sending…' : 'Send invite'}</button>
      </form>

      <div className="card team-roles">
        <h2 style={{ fontSize: '1.05rem' }}>What each role can do</h2>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          {(['owner', 'manager', 'hr'] as CompanyRole[]).map((r) => <li key={r}><strong>{COMPANY_ROLE_LABELS[r]}:</strong> {COMPANY_ROLE_DESCRIPTIONS[r]}</li>)}
        </ul>
      </div>

      <div className="table-wrap">
        <table className="table team-table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last login</th><th></th></tr></thead>
          <tbody>
            {members.map((m) => {
              const r = m.role === 'owner' ? 'owner' : normalizeCompanyRole(m.role);
              return (
                <tr key={m.id} data-member={m.email}>
                  <td data-label="Name"><strong>{m.name}</strong></td>
                  <td data-label="Email" className="small">{m.email}</td>
                  <td data-label="Role">
                    {r === 'owner' ? <span className="badge badge-ink">Owner</span> : (
                      <select aria-label={`Role for ${m.name}`} className="input input-sm" value={r} disabled={busy} onChange={(e) => run(() => put(`/api/company/team/${m.id}`, { role: e.target.value }), `${m.name} is now ${COMPANY_ROLE_LABELS[e.target.value as CompanyRole]}.`)}>
                        {ASSIGNABLE.map((x) => <option key={x} value={x}>{COMPANY_ROLE_LABELS[x]}</option>)}
                      </select>
                    )}
                  </td>
                  <td data-label="Status">{m.invitePending ? <span className="badge badge-grey">Invite pending</span> : <StatusBadge status={m.status} />}</td>
                  <td data-label="Last login" className="small muted">{m.lastLoginAt ? formatDate(m.lastLoginAt, true) : 'Not yet'}</td>
                  <td>
                    {r !== 'owner' && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {m.invitePending && <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => run(() => post(`/api/company/team/${m.id}/resend`, {}), `Invite sent again to ${m.email}.`)}>Resend invite</button>}
                        <button type="button" className="btn btn-sm btn-ghost" style={{ color: 'var(--red)' }} disabled={busy} onClick={() => remove(m)}>Remove</button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
