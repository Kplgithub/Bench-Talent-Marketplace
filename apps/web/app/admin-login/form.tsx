'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { post } from '@/lib/client';

export function AdminLoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setBusy(true); setError(null);
    try {
      await post('/api/auth/admin-login', data);
      const next = sp.get('next');
      router.push(next && next.startsWith('/admin') ? next : '/admin');
      router.refresh();
    } catch (err: any) {
      setError(err?.message || 'Email or password is incorrect.');
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <h1>Sign in</h1>
      <p className="muted small">For the platform team only.</p>
      {error && <div className="form-error">{error}</div>}
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" autoComplete="username" required /></div>
      <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" className="input" autoComplete="current-password" required /></div>
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
    </form>
  );
}
