'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { post } from '@/lib/client';
import { Wordmark } from './header';

export interface NavItem { href: string; label: string; count?: number; exact?: boolean }

/** Shared shell for the client area, company area and admin panel: top bar, sidebar on desktop, tabs on mobile. */
export function AppShell({ brand, logoUrl, who, sub, nav, children }: { brand: string; logoUrl?: string | null; who: string; sub: string; nav: NavItem[]; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const isActive = (n: NavItem) => (n.exact ? path === n.href : path === n.href || path.startsWith(n.href + '/'));
  async function logout() {
    await post('/api/auth/logout');
    router.push('/');
    router.refresh();
  }
  return (
    <>
      <header className="site-header">
        <div className="container bar">
          <Wordmark name={brand} logoUrl={logoUrl} />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Link href="/" className="btn btn-ghost btn-sm">Website</Link>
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
