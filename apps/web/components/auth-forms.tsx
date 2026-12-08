'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, post } from '@/lib/client';

function safeNext(next: string | null, fallback: string) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}

function useAfterAuth() {
  const router = useRouter();
  const sp = useSearchParams();
  return (user: { role: string }) => {
    const fallback = user.role === 'admin' ? '/admin' : user.role === 'company' ? '/company' : '/client';
    router.push(safeNext(sp.get('next'), fallback));
    router.refresh();
  };
}

export function LoginForm() {
  const after = useAfterAuth();
  const sp = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setBusy(true); setError(null);
    try {
      const r = await post('/api/auth/login', data);
      after(r.user);
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  const next = sp.get('next');
  return (
    <form onSubmit={submit} className="card auth-card">
      <h1>Log in</h1>
      <p className="muted">Clients, companies and admins all log in here.</p>
      {error && <div className="form-error">{error}</div>}
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" autoComplete="email" required /></div>
      <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" className="input" autoComplete="current-password" required /></div>
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Logging in...' : 'Log in'}</button>
      <p className="small" style={{ marginTop: 16, textAlign: 'center' }}><Link href="/forgot-password">Forgot your password?</Link></p>
      <p className="small muted" style={{ textAlign: 'center', margin: 0 }}>New here? <Link href={`/signup/client${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Client sign up</Link> or <Link href="/signup/company">company sign up</Link></p>
    </form>
  );
}

export function ClientSignupForm() {
  const after = useAfterAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setBusy(true); setError(null);
    try {
      const r = await post('/api/auth/signup/client', data);
      after(r.user);
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="card auth-card">
      <h1>Create a client account</h1>
      <p className="muted">Free. See full developer profiles, shortlist, chat with companies and schedule interviews.</p>
      {error && <div className="form-error">{error}</div>}
      <div className="field"><label htmlFor="name">Your name</label><input id="name" name="name" className="input" autoComplete="name" required minLength={2} /></div>
      <div className="field"><label htmlFor="email">Work email</label><input id="email" name="email" type="email" className="input" autoComplete="email" required /></div>
      <div className="field"><label htmlFor="phone">Phone</label><input id="phone" name="phone" type="tel" className="input" autoComplete="tel" required minLength={8} /><span className="hint">Never shown to companies.</span></div>
      <div className="field"><label htmlFor="companyName">Company name (optional)</label><input id="companyName" name="companyName" className="input" autoComplete="organization" /></div>
      <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" className="input" autoComplete="new-password" required minLength={8} /><span className="hint">At least 8 characters.</span></div>
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating account...' : 'Create account'}</button>
      <p className="tiny muted" style={{ marginTop: 14, textAlign: 'center' }}>By signing up you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
      <p className="small muted" style={{ textAlign: 'center', margin: 0 }}>Already have an account? <Link href="/login">Log in</Link></p>
    </form>
  );
}

export function CompanySignupForm() {
  const after = useAfterAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setBusy(true); setError(null);
    try {
      const r = await post('/api/auth/signup/company', data);
      after(r.user);
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="card auth-card">
      <h1>Create a company account</h1>
      <p className="muted">List the developers on your bench. Our team reviews every company before it goes live.</p>
      {error && <div className="form-error">{error}</div>}
      <div className="field"><label htmlFor="companyName">Company name</label><input id="companyName" name="companyName" className="input" autoComplete="organization" required minLength={2} /></div>
      <div className="field"><label htmlFor="contactPerson">Contact person</label><input id="contactPerson" name="contactPerson" className="input" autoComplete="name" required minLength={2} /></div>
      <div className="field"><label htmlFor="email">Work email</label><input id="email" name="email" type="email" className="input" autoComplete="email" required /></div>
      <div className="field"><label htmlFor="phone">Phone</label><input id="phone" name="phone" type="tel" className="input" autoComplete="tel" required minLength={8} /></div>
      <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" className="input" autoComplete="new-password" required minLength={8} /><span className="hint">At least 8 characters.</span></div>
      <button className="btn btn-copper btn-block" disabled={busy}>{busy ? 'Creating account...' : 'Create company account'}</button>
      <p className="tiny muted" style={{ marginTop: 14, textAlign: 'center' }}>By signing up you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
      <p className="small muted" style={{ textAlign: 'center', margin: 0 }}>Already have an account? <Link href="/login">Log in</Link></p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setBusy(true); setError(null);
    try { await post('/api/auth/forgot-password', data); setDone(true); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="card auth-card">
      <h1>Reset your password</h1>
      {done ? <div className="form-success">If an account exists for that email, a reset link is on its way. It is valid for one hour.</div> : (
        <>
          <p className="muted">Enter your email and we will send you a link to choose a new password.</p>
          {error && <div className="form-error">{error}</div>}
          <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" required /></div>
          <button className="btn btn-primary btn-block" disabled={busy}>Send reset link</button>
        </>
      )}
      <p className="small" style={{ marginTop: 16, textAlign: 'center' }}><Link href="/login">Back to log in</Link></p>
    </form>
  );
}

export function ResetPasswordForm() {
  const sp = useSearchParams();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setBusy(true); setError(null);
    try { await post('/api/auth/reset-password', { token: sp.get('token'), password: data.password }); setDone(true); setTimeout(() => router.push('/login'), 1500); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="card auth-card">
      <h1>Choose a new password</h1>
      {done ? <div className="form-success">Password updated. Taking you to log in.</div> : (
        <>
          {error && <div className="form-error">{error}</div>}
          <div className="field"><label htmlFor="password">New password</label><input id="password" name="password" type="password" className="input" autoComplete="new-password" required minLength={8} /></div>
          <button className="btn btn-primary btn-block" disabled={busy}>Update password</button>
        </>
      )}
    </form>
  );
}
