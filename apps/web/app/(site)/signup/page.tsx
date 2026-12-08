import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/ui';

export const metadata: Metadata = { title: 'Sign up', description: 'Create a free client account to hire developers, or a company account to list your bench.' };

export default function SignupPage() {
  return (
    <div className="container" style={{ padding: '48px 20px' }}>
      <div style={{ textAlign: 'center', maxWidth: 560, margin: '0 auto 32px' }}>
        <h1>Create your account</h1>
        <p className="muted" style={{ fontSize: '1.05rem' }}>Pick the account that fits you. Both take about a minute.</p>
      </div>
      <div className="grid grid-2" style={{ maxWidth: 860, margin: '0 auto' }}>
        <div className="card">
          <span className="icon" style={{ display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: 12, background: 'var(--ivory)', color: 'var(--copper)', marginBottom: 14 }}><Icon name="search" /></span>
          <h2 style={{ fontSize: '1.4rem' }}>I want to hire developers</h2>
          <p className="muted">For direct clients and companies looking for developers. Free: see full profiles, shortlist, chat and schedule interviews.</p>
          <Link href="/signup/client" className="btn btn-primary btn-block">Client sign up</Link>
        </div>
        <div className="card">
          <span className="icon" style={{ display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: 12, background: 'var(--ivory)', color: 'var(--copper)', marginBottom: 14 }}><Icon name="building" /></span>
          <h2 style={{ fontSize: '1.4rem' }}>I have developers on the bench</h2>
          <p className="muted">For IT companies. List developers, get found by clients, answer chats and manage billing from one place.</p>
          <Link href="/signup/company" className="btn btn-copper btn-block">Company sign up</Link>
        </div>
      </div>
      <p className="small muted" style={{ textAlign: 'center', marginTop: 24 }}>Already have an account? <Link href="/login">Log in</Link></p>
    </div>
  );
}
