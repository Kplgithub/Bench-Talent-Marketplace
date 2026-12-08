'use client';

import { useState } from 'react';
import { errorMessage, post, put } from '@/lib/client';

export function ClientSettingsForm({ profile }: { profile: { name: string; email: string; phone: string; companyName: string | null } }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setBusy(true); setMsg(null);
    try { await put('/api/client/me', data); setMsg({ ok: true, text: 'Saved.' }); } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(false); }
  }
  return (
    <form className="card" onSubmit={submit}>
      <h2 style={{ fontSize: '1.3rem' }}>Profile</h2>
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
      <div className="field"><label htmlFor="s-name">Name</label><input id="s-name" name="name" className="input" defaultValue={profile.name} required minLength={2} /></div>
      <div className="field"><label htmlFor="s-email">Email</label><input id="s-email" className="input" value={profile.email} disabled /></div>
      <div className="field"><label htmlFor="s-phone">Phone</label><input id="s-phone" name="phone" className="input" defaultValue={profile.phone} required minLength={8} /></div>
      <div className="field"><label htmlFor="s-company">Company name (optional)</label><input id="s-company" name="companyName" className="input" defaultValue={profile.companyName ?? ''} /></div>
      <button className="btn btn-primary" disabled={busy}>Save</button>
    </form>
  );
}

export function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    setBusy(true); setMsg(null);
    try { await post('/api/auth/change-password', data); setMsg({ ok: true, text: 'Password updated.' }); form.reset(); } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(false); }
  }
  return (
    <form className="card" onSubmit={submit}>
      <h2 style={{ fontSize: '1.3rem' }}>Change password</h2>
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
      <div className="field"><label htmlFor="p-cur">Current password</label><input id="p-cur" name="currentPassword" type="password" className="input" autoComplete="current-password" required /></div>
      <div className="field"><label htmlFor="p-new">New password</label><input id="p-new" name="newPassword" type="password" className="input" autoComplete="new-password" required minLength={8} /></div>
      <button className="btn btn-outline" disabled={busy}>Update password</button>
    </form>
  );
}
