import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const API_URL = (process.env.API_URL || 'http://localhost:4000').replace(/\/$/, '');

let redirectCache: { at: number; rules: { from_path: string; to_path: string; status_code: number }[] } | null = null;

async function redirects() {
  if (redirectCache && Date.now() - redirectCache.at < 60_000) return redirectCache.rules;
  try {
    const r = await fetch(`${API_URL}/api/public/seo/redirects`, { signal: AbortSignal.timeout(1500) });
    redirectCache = { at: Date.now(), rules: r.ok ? await r.json() : [] };
  } catch {
    redirectCache = { at: Date.now(), rules: redirectCache?.rules ?? [] };
  }
  return redirectCache.rules;
}

/**
 * Runs before every page: keeps the admin panel on its own address, admin-managed
 * redirects, and a login gate for the client and company areas. Role checks happen again in each area's layout.
 */
/** The admin panel has its own address: admin.<site> (admin.localhost on a computer). */
function isAdminHost(req: NextRequest) {
  const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').split(':')[0].toLowerCase();
  const configured = (process.env.ADMIN_HOST || '').toLowerCase();
  return host.startsWith('admin.') || (!!configured && host === configured);
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const adminArea = /^\/admin(\/|$)/.test(pathname) || pathname === '/admin-login';

  if (isAdminHost(req)) {
    if (pathname === '/login') return NextResponse.rewrite(new URL(`/admin-login${req.nextUrl.search}`, req.url));
    if (pathname === '/admin-login') return NextResponse.redirect(new URL('/login', req.url));
    if (!/^\/admin(\/|$)/.test(pathname)) return NextResponse.redirect(new URL('/admin', req.url));
    if (!req.cookies.get('bh_admin')) {
      const url = new URL('/login', req.url);
      if (pathname !== '/admin') url.searchParams.set('next', pathname);
      return NextResponse.redirect(url);
    }
    const res = NextResponse.next();
    res.headers.set('x-robots-tag', 'noindex, nofollow');
    return res;
  }

  // On the website the admin panel does not exist.
  if (adminArea) return NextResponse.rewrite(new URL('/__not-found', req.url), { status: 404 });

  const rule = (await redirects()).find((r) => r.from_path === pathname);
  if (rule) return NextResponse.redirect(new URL(rule.to_path, req.url), rule.status_code as 301 | 302 | 307 | 308);

  const protectedArea = /^\/(client|company)(\/|$)/.test(pathname);
  if (protectedArea && !req.cookies.get('bh_session')) {
    const url = new URL('/login', req.url);
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|webp|ico|txt|xml)).*)'],
};
