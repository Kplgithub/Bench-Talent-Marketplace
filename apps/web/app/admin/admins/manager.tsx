'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { errorMessage, post, put } from '@/lib/client';
import { formatDate } from '@/lib/format';
import { StatusBadge } from '@/components/ui';

interface Admin { id: string; name: string; email: string; permissions: string[]; status: string; createdAt: string; lastLoginAt: string | null }

export function AdminUsers({ admins, all, meId }: { admins: Admin[]; all: string[]; meId: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Partial<Admin> & { password?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const perms = editing?.permissions ?? ['*'];
  const toggle = (p: string) => {
    if (p === '*') return setEditing({ ...editing, permissions: perms.includes('*') ? [] : ['*'] });
    const next = perms.filter((x) => x !== '*');
    setEditing({ ...editing, permissions: next.includes(p) ? next.filter((x) => x !== p) : [...next, p] });
  };
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!editing) return;
    setBusy(true); setErr(null);
    try {
      if (editing.id) await put(`/api/admin/admins/${editing.id}`, { permissions: perms, ...(editing.password ? { password: editing.password } : {}) });
      else await post('/api/admin/admins', { name: editing.name, email: editing.email, password: editing.password, permissions: perms });
      setEditing(null); router.refresh();
    } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
  }
  async function setStatus(id: string, status: string) {
    setBusy(true); setErr(null);
    try { await put(`/api/admin/admins/${id}`, { status }); router.refresh(); } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
  }
  return (
    <>
      {err && <div className="form-error">{err}</div>}
      <div style={{ marginBottom: 14 }}><button className="btn btn-primary" onClick={() => setEditing({ permissions: ['*'] })}>Add admin</button></div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Permissions</th><th>Status</th><th>Added</th><th>Last login</th><th></th></tr></thead>
          <tbody>
            {admins.map((a) => (
              <tr key={a.id}>
                <td><strong>{a.name}</strong>{a.id === meId && <span className="small muted"> (you)</span>}<br /><span className="small muted">{a.email}</span></td>
                <td className="small">{a.permissions.includes('*') ? 'All sections' : a.permissions.join(', ') || 'none'}</td>
                <td><StatusBadge status={a.status} /></td><td>{formatDate(a.createdAt)}</td><td>{a.lastLoginAt ? formatDate(a.lastLoginAt) : '—'}</td>
                <td><div className="actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => setEditing(a)}>Edit</button>
                  {a.id !== meId && (a.status === 'active' ? <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setStatus(a.id, 'suspended')}>Suspend</button> : <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setStatus(a.id, 'active')}>Reactivate</button>)}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <h2 style={{ fontSize: '1.2rem', marginTop: 0 }}>{editing.id ? `Edit ${editing.name}` : 'New admin'}</h2>
            {!editing.id && <>
              <div className="field"><label htmlFor="a-name">Name</label><input id="a-name" className="input" value={editing.name ?? ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required /></div>
              <div className="field"><label htmlFor="a-email">Email</label><input id="a-email" type="email" className="input" value={editing.email ?? ''} onChange={(e) => setEditing({ ...editing, email: e.target.value })} required /></div>
            </>}
            <div className="field"><label htmlFor="a-pass">{editing.id ? 'New password (leave empty to keep)' : 'Password'}</label><input id="a-pass" type="password" className="input" autoComplete="new-password" minLength={8} value={editing.password ?? ''} onChange={(e) => setEditing({ ...editing, password: e.target.value })} required={!editing.id} /></div>
            <div className="field"><label>Permissions</label>
              <div className="perm-grid">
                <label className="check"><input type="checkbox" checked={perms.includes('*')} onChange={() => toggle('*')} /> All sections</label>
                {all.map((p) => <label key={p} className="check"><input type="checkbox" checked={perms.includes('*') || perms.includes(p)} disabled={perms.includes('*')} onChange={() => toggle(p)} /> {p}</label>)}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}><button className="btn btn-primary" disabled={busy}>Save</button><button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button></div>
          </form>
        </div>
      )}
    </>
  );
}
