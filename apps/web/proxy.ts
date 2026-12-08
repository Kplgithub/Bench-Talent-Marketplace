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
 * Runs before every page: admin-managed redirects, and a login gate for the
 * client, company and admin areas. Role checks happen again in each area's layout.
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const rule = (await redirects()).find((r) => r.from_path === pathname);
  if (rule) return NextResponse.redirect(new URL(rule.to_path, req.url), rule.status_code as 301 | 302 | 307 | 308);

  const protectedArea = /^\/(client|company|admin)(\/|$)/.test(pathname);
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
