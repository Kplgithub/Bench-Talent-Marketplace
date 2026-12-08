'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from './ui';
import { post } from '@/lib/client';
import type { SessionUser } from '@/lib/api';

const NAV = [
  { href: '/search', label: 'Find developers', key: 'findDevelopers' },
  { href: '/companies', label: 'Companies', key: 'companies' },
  { href: '/how-it-works', label: 'How it works', key: 'howItWorks' },
  { href: '/for-companies', label: 'For companies', key: 'forCompanies' },
  { href: '/blog', label: 'Blog', key: 'blog' },
];

export type UiStrings = { nav: Record<string, string> } | null | undefined;

/** English / Hindi switch. Stores the choice in a cookie (and on the account when logged in), then re-renders the page. */
export function LangSwitch({ lang, compact }: { lang: 'en' | 'hi'; compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function choose(next: 'en' | 'hi') {
    if (next === lang || busy) return;
    setBusy(true);
    try { await post('/api/auth/lang', { lang: next }); router.refresh(); } finally { setBusy(false); }
  }
  return (
    <div className={`lang-switch${compact ? ' compact' : ''}`} role="group" aria-label="Language">
      <button type="button" className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => choose('en')} lang="en">EN</button>
      <button type="button" className={lang === 'hi' ? 'on' : ''} aria-pressed={lang === 'hi'} onClick={() => choose('hi')} lang="hi">हिं</button>
    </div>
  );
}

export function Wordmark({ name, logoUrl }: { name: string; logoUrl?: string | null }) {
  return (
    <Link href="/" className="wordmark" aria-label={`${name} home`}>
      {/* Admin can upload a custom logo; otherwise the brand mark from /public is used. */}
      <img src={logoUrl || '/logo-mark.svg'} alt="" width={30} height={30} className="mark-img" style={logoUrl ? { height: 30, width: 'auto' } : undefined} />
      <span>{name}</span>
    </Link>
  );
}

function areaFor(user: SessionUser | null, t: (k: string, en: string) => string) {
  if (!user) return null;
  if (user.role === 'admin') return { href: '/admin', label: t('adminPanel', 'Admin panel') };
  if (user.role === 'company') return { href: '/company', label: t('companyArea', 'Company area') };
  return { href: '/client', label: t('myAccount', 'My account') };
}

export function Header({ brand, logoUrl, user, lang = 'en', ui }: { brand: string; logoUrl?: string | null; user: SessionUser | null; lang?: 'en' | 'hi'; ui?: UiStrings }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const router = useRouter();
  const t = (k: string, en: string) => (lang === 'hi' && ui?.nav?.[k]) || en;
  const area = areaFor(user, t);

  async function logout() {
    await post('/api/auth/logout');
    setOpen(false);
    router.push('/');
    router.refresh();
  }

  return (
    <header className="site-header">
      <div className="container bar">
        <Wordmark name={brand} logoUrl={logoUrl} />
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={path === n.href || path.startsWith(n.href + '/') ? 'active' : ''}>{t(n.key, n.label)}</Link>
          ))}
        </nav>
        <div className="header-actions">
          <LangSwitch lang={lang} />
          {area ? (
            <>
              <Link href={area.href} className="btn btn-outline btn-sm">{area.label}</Link>
              <button className="btn btn-ghost btn-sm" onClick={logout}>{t('logout', 'Log out')}</button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost btn-sm">{t('login', 'Login')}</Link>
              <Link href="/signup" className="btn btn-primary btn-sm">{t('signup', 'Sign up')}</Link>
            </>
          )}
        </div>
        <button className="menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Icon name={open ? 'close' : 'menu'} size={22} />
        </button>
      </div>
      {open && (
        <div className="mobile-menu">
          <div className="container">
            {NAV.map((n) => <Link key={n.href} href={n.href} onClick={() => setOpen(false)}>{t(n.key, n.label)}</Link>)}
            {area && <Link href={area.href} onClick={() => setOpen(false)}>{area.label}</Link>}
            <div className="actions">
              <LangSwitch lang={lang} compact />
              {area ? (
                <button className="btn btn-outline" onClick={logout}>{t('logout', 'Log out')}</button>
              ) : (
                <>
                  <Link href="/login" className="btn btn-outline" onClick={() => setOpen(false)}>{t('login', 'Login')}</Link>
                  <Link href="/signup" className="btn btn-primary" onClick={() => setOpen(false)}>{t('signup', 'Sign up')}</Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
