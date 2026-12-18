'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { req } from '@/lib/client';
import { del, errorMessage, post } from '@/lib/client';
import { checkCompanyEmail, checkWorkEmail } from '@benchhire/shared';
import { Icon } from '@/components/ui';
import { BRAND } from '@/lib/brand';
import { firstVisitId } from '@/lib/visit';

const OAUTH_ERRORS: Record<string, string> = {
  oauth_not_configured: 'Social login is not set up yet. Use your email and password.',
  oauth_state: 'The login link expired. Please try again.',
  oauth_no_email: 'We could not read an email address from that account. Use email and password instead.',
  oauth_failed: 'Login with that account did not work. Please try again.',
  unknown_provider: 'Unknown login provider.',
  company_needs_details: 'Companies need to sign up with the company form first.',
  oauth_personal_email: 'That account uses a personal email such as Gmail. Use the Google or LinkedIn account of your work email, or sign up with your work email below.',
  suspended: 'This account is suspended. Contact support.',
};

/** Google and LinkedIn buttons. Shown only when the server has keys for that provider. */
export function SocialLogin({ role, next, label = 'Or continue with' }: { role: 'client' | 'company' | 'any'; next?: string | null; label?: string }) {
  const [av, setAv] = useState<{ google: boolean; linkedin: boolean } | null>(null);
  useEffect(() => { req('/api/auth/providers').then(setAv).catch(() => setAv(null)); }, []);
  if (!av || (!av.google && !av.linkedin)) return null;
  const href = (p: string) => `/api/auth/oauth/${p}/start?role=${role}${next ? `&next=${encodeURIComponent(next)}` : ''}`;
  return (
    <div className="social-login">
      <div className="divider"><span>{label}</span></div>
      <div style={{ display: 'grid', gap: 8 }}>
        {av.google && <a href={href('google')} className="btn btn-outline btn-block"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1C3.3 21.3 7.3 24 12 24z"/><path fill="#FBBC05" d="M5.3 14.3c-.5-1.5-.5-3.1 0-4.6V6.6H1.3c-1.7 3.4-1.7 7.4 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.7c1.7 0 3.3.6 4.5 1.8l3.4-3.4C17.9 1.2 15.1 0 12 0 7.3 0 3.3 2.7 1.3 6.6l4 3.1c.9-2.9 3.6-5 6.7-5z"/></svg> Continue with Google</a>}
        {av.linkedin && <a href={href('linkedin')} className="btn btn-outline btn-block"><svg width="18" height="18" viewBox="0 0 24 24" fill="#0A66C2" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zm7 0h3.8v1.7h.1c.5-1 1.8-2 3.7-2 4 0 4.7 2.6 4.7 6V21h-4v-5.3c0-1.3 0-2.9-1.8-2.9s-2 1.4-2 2.8V21h-4z"/></svg> Continue with LinkedIn</a>}
      </div>
    </div>
  );
}

type SocialPending = { provider: 'google' | 'linkedin'; email: string; name: string };
const PROVIDER_NAME = { google: 'Google', linkedin: 'LinkedIn' } as const;

/** A verified Google or LinkedIn account waiting for its sign-up form to be finished (null when there is none). */
function useSocialPending() {
  const [pending, setPending] = useState<SocialPending | null>(null);
  useEffect(() => { req('/api/auth/social').then((r) => setPending(r.pending)).catch(() => setPending(null)); }, []);
  async function cancel() { await del('/api/auth/social').catch(() => undefined); setPending(null); }
  return { pending, cancel };
}

/** Shown on the sign-up forms in place of email and password when a social account is waiting. */
function SocialPendingBox({ pending, cancel }: { pending: SocialPending; cancel: () => void }) {
  return (
    <div className="social-pending">
      <p><strong>Signed in with {PROVIDER_NAME[pending.provider]}</strong> as <span className="social-email">{pending.email}</span>. Fill in the details below to finish. No password needed.</p>
      <input type="hidden" name="email" value={pending.email} />
      <button type="button" className="link-btn" onClick={cancel}>Use a different email</button>
    </div>
  );
}

/** Note on the "Create your account" page after a new person signed in with Google or LinkedIn from the login page. */
export function SocialChooseNote() {
  const { pending } = useSocialPending();
  if (!pending) return null;
  return <div className="social-pending" style={{ maxWidth: 560, margin: '0 auto 24px' }}><p><strong>Signed in with {PROVIDER_NAME[pending.provider]}</strong> as <span className="social-email">{pending.email}</span>. There is no account for this email yet. Pick the account that fits you to finish.</p></div>;
}

function UrlError() {
  const sp = useSearchParams();
  const e = sp.get('error');
  return e && OAUTH_ERRORS[e] ? <div className="form-error">{OAUTH_ERRORS[e]}</div> : null;
}

type Panel = { image: string; pos: string; title: string; points: string[]; alt?: string };

const PANELS: Record<'login' | 'client' | 'company' | 'reset', Panel> = {
  login: { image: '/images/auth/login.jpg', pos: '30% 40%', title: 'Welcome back', points: ['Pick up your chats and shortlist where you left off', 'See who has replied and what changed', 'Everything stays on the platform'] },
  client: { image: '/images/auth/client.jpg', pos: '55% 40%', title: 'Find the right developer this week', points: ['Search by skill and see a match score for every profile', 'Shortlist for free and ask the company to share details', 'Developers are already employed and vetted by their company'] },
  company: { image: '/images/auth/company.jpg', pos: '75% 30%', title: 'Turn your bench into new projects', points: ['List developers and get found by clients worldwide', 'Chat with clients and track every conversation', 'Complete profiles rank higher in search'] },
  reset: { image: '/images/auth/forgot.jpg', pos: '45% 30%', title: 'Back in a minute', points: ['We email you a secure link', 'The link works for one hour', 'Your chats and shortlist are safe'] },
};

/** Two-column layout: the form on one side, a dark panel with an illustration on the other (hidden on phones). */
export function AuthShell({ panel, children }: { panel: keyof typeof PANELS; children: React.ReactNode }) {
  const p = PANELS[panel];
  return (
    <div className="auth-shell">
      <aside className="auth-panel" aria-hidden="true">
        <img src={p.image} alt="" width={1400} height={933} className="auth-photo" style={{ objectPosition: p.pos }} loading="eager" decoding="async" />
        <div className="auth-caption">
          <h2>{p.title}</h2>
          <ul>{p.points.map((t) => <li key={t}><span><Icon name="check" size={14} /></span>{t}</li>)}</ul>
        </div>
      </aside>
      <div className="auth-form-side">{children}</div>
    </div>
  );
}

/** Password with a show/hide button. */
function PasswordField({ id = 'password', label = 'Password', autoComplete, hint }: { id?: string; label?: string; autoComplete: string; hint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-wrap">
        <input id={id} name={id} type={show ? 'text' : 'password'} className="input" autoComplete={autoComplete} required minLength={autoComplete === 'new-password' ? 8 : undefined} />
        <button type="button" className="input-eye" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? 'Hide' : 'Show'}</button>
      </div>
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

/** Work email with the same rules the server enforces, shown as soon as the person leaves the field. */
function EmailField({ companyName, label = 'Work email', checkCompany = true }: { companyName?: string; label?: string; checkCompany?: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  function check(e: React.FocusEvent<HTMLInputElement>) {
    const v = e.currentTarget.value.trim();
    if (!v) return setMsg(null);
    const r = checkCompany && companyName && companyName.trim().length >= 2 ? checkCompanyEmail(v, companyName) : checkWorkEmail(v);
    setMsg(r.ok ? null : r.message);
  }
  return (
    <div className="field">
      <label htmlFor="email">{label}</label>
      <input id="email" name="email" type="email" className={`input${msg ? ' invalid' : ''}`} autoComplete="email" required onBlur={check} aria-describedby="email-hint" aria-invalid={!!msg} placeholder="name@yourcompany.com" />
      <span id="email-hint" className={msg ? 'hint hint-error' : 'hint'}>{msg ?? 'Your official company email. Personal addresses such as Gmail are not accepted.'}</span>
    </div>
  );
}

function Legal() {
  return <p className="tiny muted" style={{ marginTop: 14, textAlign: 'center' }}>By signing up you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>;
}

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
  const urlError = sp.get('error');
  return (
    <AuthShell panel="login">
      <form onSubmit={submit} className="card auth-card">
        <h1>Log in</h1>
        <p className="muted">Clients and companies log in here.</p>
        {(error || (urlError && OAUTH_ERRORS[urlError])) && <div className="form-error">{error ?? OAUTH_ERRORS[urlError!]}</div>}
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" autoComplete="email" required placeholder="name@yourcompany.com" /></div>
        <PasswordField autoComplete="current-password" />
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Logging in...' : 'Log in'}</button>
        <SocialLogin role="any" next={next} />
        <p className="auth-forgot"><Link href="/forgot-password">Forgot your password?</Link></p>
        <div className="auth-alt">
          <span>New to {BRAND}?</span>
          <div className="auth-alt-btns">
            <Link href={`/signup/client${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="btn btn-outline">I want to hire</Link>
            <Link href="/signup/company" className="btn btn-outline">I have a bench</Link>
          </div>
        </div>
      </form>
    </AuthShell>
  );
}

export function ClientSignupForm() {
  const after = useAfterAuth();
  const sp = useSearchParams();
  const { pending, cancel } = useSocialPending();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [company, setCompany] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setBusy(true); setError(null);
    try {
      const r = await post('/api/auth/signup/client', { ...data, visitId: firstVisitId() });
      after(r.user);
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  return (
    <AuthShell panel="client">
      <form onSubmit={submit} className="card auth-card">
        <h1>Create a client account</h1>
        <p className="muted">Free. Search developers, shortlist, and ask the company to share full details.</p>
        {error ? <div className="form-error">{error}</div> : <UrlError />}
        {pending && <SocialPendingBox pending={pending} cancel={cancel} />}
        <div className="field"><label htmlFor="name">Your name</label><input key={pending?.email ?? 'name'} id="name" name="name" className="input" autoComplete="name" required minLength={2} defaultValue={pending?.name ?? ''} /></div>
        <div className="field"><label htmlFor="companyName">Company name</label><input id="companyName" name="companyName" className="input" autoComplete="organization" required minLength={2} value={company} onChange={(e) => setCompany(e.target.value)} /></div>
        {!pending && <EmailField companyName={company} />}
        {!pending && <PasswordField autoComplete="new-password" hint="At least 8 characters." />}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating account...' : 'Create account'}</button>
        {!pending && <SocialLogin role="client" next={sp.get('next')} label="Or sign up with" />}
        <Legal />
        <div className="auth-alt">
          <span>Already have an account?</span>
          <div className="auth-alt-btns"><Link href="/login" className="btn btn-outline">Log in</Link></div>
        </div>
      </form>
    </AuthShell>
  );
}

export function CompanySignupForm() {
  const after = useAfterAuth();
  const sp = useSearchParams();
  const { pending, cancel } = useSocialPending();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [company, setCompany] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setBusy(true); setError(null);
    try {
      const r = await post('/api/auth/signup/company', { ...data, visitId: firstVisitId() });
      after(r.user);
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  return (
    <AuthShell panel="company">
      <form onSubmit={submit} className="card auth-card">
        <h1>Create a company account</h1>
        <p className="muted">List the developers on your bench. Our team reviews every company before it goes live.</p>
        {error ? <div className="form-error">{error}</div> : <UrlError />}
        {pending && <SocialPendingBox pending={pending} cancel={cancel} />}
        <div className="field"><label htmlFor="companyName">Company name</label><input id="companyName" name="companyName" className="input" autoComplete="organization" required minLength={2} value={company} onChange={(e) => setCompany(e.target.value)} /></div>
        <div className="field"><label htmlFor="contactPerson">Contact person</label><input key={pending?.email ?? 'contact'} id="contactPerson" name="contactPerson" className="input" autoComplete="name" required minLength={2} defaultValue={pending?.name ?? ''} /></div>
        {!pending && <EmailField companyName={company} />}
        {!pending && <PasswordField autoComplete="new-password" hint="At least 8 characters." />}
        <button className="btn btn-copper btn-block" disabled={busy}>{busy ? 'Creating account...' : 'Create company account'}</button>
        {!pending && <SocialLogin role="company" next={sp.get('next')} label="Or sign up with" />}
        <Legal />
        <div className="auth-alt">
          <span>Already have an account?</span>
          <div className="auth-alt-btns"><Link href="/login" className="btn btn-outline">Log in</Link></div>
        </div>
      </form>
    </AuthShell>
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
    <AuthShell panel="reset">
      <form onSubmit={submit} className="card auth-card">
        <h1>Reset your password</h1>
        {done ? <div className="form-success">If an account exists for that email, a reset link is on its way. It is valid for one hour.</div> : (
          <>
            <p className="muted">Enter your email and we will send you a link to choose a new password.</p>
            {error && <div className="form-error">{error}</div>}
            <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" required autoComplete="email" placeholder="name@yourcompany.com" /></div>
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Sending...' : 'Send reset link'}</button>
          </>
        )}
        <div className="auth-alt">
          <span>Remembered it?</span>
          <div className="auth-alt-btns"><Link href="/login" className="btn btn-outline">Back to log in</Link></div>
        </div>
      </form>
    </AuthShell>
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
    <AuthShell panel="reset">
      <form onSubmit={submit} className="card auth-card">
        <h1>Choose a new password</h1>
        {done ? <div className="form-success">Password updated. Taking you to log in.</div> : (
          <>
            {error && <div className="form-error">{error}</div>}
            <PasswordField label="New password" autoComplete="new-password" hint="At least 8 characters." />
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Updating...' : 'Update password'}</button>
          </>
        )}
      </form>
    </AuthShell>
  );
}
