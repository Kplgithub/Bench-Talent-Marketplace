import type { Metadata } from 'next';
import { privateMetadata } from '@/lib/seo';
import Link from 'next/link';
import { Suspense } from 'react';
import { Icon } from '@/components/ui';
import { SocialChooseNote } from '@/components/auth-forms';

// Private page: kept out of search results, links on it are still followed.
export const metadata: Metadata = privateMetadata('Sign up');

const CHOICES = [
  { href: '/signup/client', tone: 'client', img: '/images/auth/choose.jpg', title: 'I want to hire developers', body: 'For direct clients and companies looking for developers.', points: ['See full profiles and match scores', 'Shortlist for free and request company details', 'Chat, interview and send offers'], cta: 'Client sign up', btn: 'btn-primary' },
  { href: '/signup/company', tone: 'company', img: '/images/auth/company.jpg', title: 'I have developers on the bench', body: 'For IT companies that want their idle developers hired.', points: ['List developers and get found worldwide', 'Approve client requests, chat and track every conversation', 'Complete profiles rank higher in search'], cta: 'Company sign up', btn: 'btn-copper' },
];

export default function SignupPage() {
  return (
    <section className="choose">
      <div className="container">
        <div className="choose-head">
          <span className="eyebrow">Join in a minute</span>
          <h1>Create your account</h1>
          <p>Pick the account that fits you. Use your official work email.</p>
        </div>
        <Suspense fallback={null}><SocialChooseNote /></Suspense>
        <div className="choose-grid">
          {CHOICES.map((c) => (
            <Link key={c.href} href={c.href} className={`choose-card ${c.tone}`}>
              <div className="choose-art"><img src={c.img} alt="" width={420} height={300} loading="eager" /></div>
              <div className="choose-body">
                <h2>{c.title}</h2>
                <p>{c.body}</p>
                <ul>{c.points.map((p) => <li key={p}><Icon name="check" size={15} />{p}</li>)}</ul>
                <span className={`btn ${c.btn} btn-block`}>{c.cta} <Icon name="arrow" size={16} /></span>
              </div>
            </Link>
          ))}
        </div>
        <p className="small muted" style={{ textAlign: 'center', marginTop: 28 }}>Already have an account? <Link href="/login">Log in</Link></p>
      </div>
    </section>
  );
}
