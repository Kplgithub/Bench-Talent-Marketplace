'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { post } from '@/lib/client';
import { Wordmark } from './header';
import { NotificationBell } from './notification-bell';

import { AdminIcon } from './admin/icons';

export interface NavItem { href: string; label: string; count?: number; exact?: boolean; group?: string; icon?: string }

/** Shared shell for the client area, company area and admin panel: top bar, sidebar on desktop, tabs on mobile. */
export function AppShell({ brand, logoUrl, who, sub, nav, children, variant, siteUrl = '/' }: { brand: string; logoUrl?: string | null; who: string; sub: string; nav: NavItem[]; children: React.ReactNode; variant?: 'admin'; siteUrl?: string }) {
  const path = usePathname();
  const router = useRouter();
  const isActive = (n: NavItem) => (n.exact ? path === n.href : path === n.href || path.startsWith(n.href + '/'));
  async function logout() {
    await post('/api/auth/logout');
    router.push('/');
    router.refresh();
  }
  if (variant === 'admin') {
    const groups: { name: string; items: NavItem[] }[] = [];
    for (const n of nav) {
      const g = n.group ?? '';
      const last = groups[groups.length - 1];
      if (last && last.name === g) last.items.push(n); else groups.push({ name: g, items: [n] });
    }
    const current = nav.filter(isActive).sort((a, b) => b.href.length - a.href.length)[0];
    return (
      <div className="adm">
        <aside className="adm-side" aria-label="Admin menu">
          <div className="adm-brand"><Wordmark name={brand} logoUrl={logoUrl} /><span className="adm-tag">Admin</span></div>
          <nav aria-label="Sections">
            {groups.map((g) => (
              <div key={g.name || 'main'} className="adm-group">
                {g.name && <div className="adm-group-name">{g.name}</div>}
                {g.items.map((n) => (
                  <Link key={n.href} href={n.href} className={isActive(n) ? 'active' : ''} aria-current={isActive(n) ? 'page' : undefined}>
                    <AdminIcon name={n.icon ?? 'dot'} />
                    <span className="adm-label">{n.label}</span>
                    {n.count ? <span className="count">{n.count}</span> : null}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
          <div className="adm-who"><div className="adm-avatar" aria-hidden="true">{sub.trim().charAt(0).toUpperCase()}</div><div><div className="name">{sub}</div><div className="sub">{who}</div></div></div>
        </aside>
        <div className="adm-body">
          <header className="adm-top">
            <div className="adm-crumb"><span className="muted">Admin</span><span aria-hidden="true">/</span><strong>{current?.label ?? 'Dashboard'}</strong></div>
            <form action="/admin/companies" className="adm-search" role="search">
              <AdminIcon name="search" />
              <input name="q" type="search" placeholder="Search companies" aria-label="Search companies" className="input" />
            </form>
            <div className="adm-top-actions">
              <a href={siteUrl} className="btn btn-ghost btn-sm" target="_blank" rel="noopener">Website</a>
              <button className="btn btn-outline btn-sm" onClick={async () => { await post('/api/auth/logout'); router.push('/login'); router.refresh(); }}>Log out</button>
            </div>
          </header>
          <nav className="app-tabs adm-tabs" aria-label="Sections">
            {nav.map((n) => <Link key={n.href} href={n.href} className={isActive(n) ? 'active' : ''}>{n.label}{n.count ? ` (${n.count})` : ''}</Link>)}
          </nav>
          <main className="adm-main" id="main">{children}</main>
        </div>
      </div>
    );
  }
  return (
    <>
      <header className="site-header">
        <div className="container bar">
          <Wordmark name={brand} logoUrl={logoUrl} />
          <div className="app-top-actions">
            <NotificationBell />
            <Link href="/" className="btn btn-ghost btn-sm app-site-link">Website</Link>
            <button className="btn btn-outline btn-sm" onClick={logout}>Log out</button>
          </div>
        </div>
      </header>
      <nav className="app-tabs" aria-label="Sections">
        {nav.map((n) => <Link key={n.href} href={n.href} className={isActive(n) ? 'active' : ''}>{n.label}{n.count ? ` (${n.count})` : ''}</Link>)}
      </nav>
      <div className="app-shell">
        <aside className="app-side">
          <div className="who"><div className="name">{who}</div><div className="sub">{sub}</div></div>
          <nav aria-label="Sections">
            {nav.map((n) => <Link key={n.href} href={n.href} className={isActive(n) ? 'active' : ''}>{n.label}{n.count ? <span className="count">{n.count}</span> : null}</Link>)}
          </nav>
        </aside>
        <div className="app-main">{children}</div>
      </div>
    </>
  );
}
