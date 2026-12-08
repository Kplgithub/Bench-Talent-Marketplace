'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { StatusBadge } from '@/components/ui';
import { del, errorMessage, post } from '@/lib/client';
import { formatDate } from '@/lib/format';

interface Member { id: string; name: string; email: string; status: string; role: 'owner' | 'member'; lastLoginAt: string | null; joinedAt: string }

export function TeamManager({ members, myRole }: { members: Member[]; myRole: 'owner' | 'member' }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try { await post('/api/company/team', { name, email }); setMsg({ ok: true, text: `Invite sent to ${email}.` }); setName(''); setEmail(''); router.refresh(); } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(false); }
  }
  async function remove(m: Member) {
    if (!confirm(`Remove ${m.name} from the team? Their login stops working.`)) return;
    setBusy(true); setMsg(null);
    try { await del(`/api/company/team/${m.id}`); router.refresh(); } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(false); }
  }
  return (
    <div className="stack">
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
      {myRole === 'owner' ? (
        <form className="card" onSubmit={invite}>
          <h2 style={{ fontSize: '1.15rem' }}>Invite a team member</h2>
          <div className="form-row">
            <div className="field"><label htmlFor="tm-name">Name</label><input id="tm-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} /></div>
            <div className="field"><label htmlFor="tm-email">Work email</label><input id="tm-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          </div>
          <button className="btn btn-primary" disabled={busy || members.length >= 10}>{busy ? 'Sending…' : 'Send invite'}</button>
        </form>
      ) : <div className="notice">Only the account owner can add or remove team members.</div>}
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last login</th><th></th></tr></thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td><strong>{m.name}</strong></td><td className="small">{m.email}</td><td>{m.role === 'owner' ? <span className="badge badge-ink">Owner</span> : <span className="badge badge-grey">Member</span>}</td><td><StatusBadge status={m.status} /></td><td className="small muted">{m.lastLoginAt ? formatDate(m.lastLoginAt, true) : 'Not yet'}</td>
                <td>{myRole === 'owner' && m.role !== 'owner' && <button className="btn btn-sm btn-ghost" style={{ color: 'var(--red)' }} disabled={busy} onClick={() => remove(m)}>Remove</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
