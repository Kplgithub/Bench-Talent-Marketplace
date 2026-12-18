'use client';

import Link from 'next/link';
import { CompanySuggestInput } from './company-suggest';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from './ui';
import { ThemeSwitch } from './theme-switch';
import { NotificationBell } from './notification-bell';
import './header.css';
import { post } from '@/lib/client';
import type { SessionUser } from '@/lib/api';

const NAV = [
  { href: '/search', label: 'Find developers' },
  { href: '/companies', label: 'Companies' },
  { href: '/how-it-works', label: 'How it works' },
  { href: '/for-companies', label: 'For companies' },
  { href: '/blog', label: 'Blog' },
];

export function Wordmark({ name, logoUrl }: { name: string; logoUrl?: string | null }) {
  return (
    <Link href="/" className="wordmark" aria-label={`${name} home`}>
      {/* Admin can upload a custom logo; otherwise the brand mark from /public is used. */}
      <img src={logoUrl || '/logo-mark.svg'} alt="" width={30} height={30} className="mark-img" style={logoUrl ? { height: 30, width: 'auto' } : undefined} />
      <span>{name}</span>
    </Link>
  );
}

function areaFor(user: SessionUser | null) {
  if (!user) return null;
  if (user.role === 'admin') return { href: '/admin', label: 'Admin panel' };
  if (user.role === 'company') return { href: '/company', label: 'Company area' };
  return { href: '/client', label: 'My account' };
}

/** Company search in the header: name or technology, opens the companies directory. */
function CompanySearch({ onDone, id }: { onDone?: () => void; id: string }) {
  const router = useRouter();
  return (
    <form className="hdr-search" role="search" aria-label="Search companies" onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('company') ?? '').trim(); router.push(`/companies${v ? `?q=${encodeURIComponent(v)}` : ''}`); onDone?.(); }}>
      <label htmlFor={id} className="visually-hidden">Search companies</label>
      <Icon name="search" size={16} />
      <CompanySuggestInput id={id} name="company" placeholder="Search companies" onPick={onDone} />
    </form>
  );
}

export function Header({ brand, logoUrl, user }: { brand: string; logoUrl?: string | null; user: SessionUser | null }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const router = useRouter();
  const area = areaFor(user);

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
            <Link key={n.href} href={n.href} className={path === n.href || path.startsWith(n.href + '/') ? 'active' : ''}>{n.label}</Link>
          ))}
        </nav>
        <div className="header-actions">
          <CompanySearch id="hdr-company-q" />
          <Link href="/companies" className="hdr-search-icon" aria-label="Search companies"><Icon name="search" size={17} /></Link>
          {area ? (
            <>
              <Link href={area.href} className="btn btn-outline btn-sm">{area.label}</Link>
              <button className="btn btn-ghost btn-sm" onClick={logout}>{'Log out'}</button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost btn-sm">{'Login'}</Link>
              <Link href="/signup" className="btn btn-primary btn-sm">{'Sign up'}</Link>
            </>
          )}
        </div>
        {user && (user.role === 'client' || user.role === 'company') && <NotificationBell />}
        <ThemeSwitch />
        <button className="menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Icon name={open ? 'close' : 'menu'} size={22} />
        </button>
      </div>
      {open && (
        <div className="mobile-menu">
          <div className="container">
            <CompanySearch id="hdr-company-q-m" onDone={() => setOpen(false)} />
            {NAV.map((n) => <Link key={n.href} href={n.href} onClick={() => setOpen(false)}>{n.label}</Link>)}
            {area && <Link href={area.href} onClick={() => setOpen(false)}>{area.label}</Link>}
            <div className="actions">
              {area ? (
                <button className="btn btn-outline" onClick={logout}>{'Log out'}</button>
              ) : (
                <>
                  <Link href="/login" className="btn btn-outline" onClick={() => setOpen(false)}>{'Login'}</Link>
                  <Link href="/signup" className="btn btn-primary" onClick={() => setOpen(false)}>{'Sign up'}</Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
