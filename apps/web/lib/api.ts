import 'server-only';
import { cookies } from 'next/headers';

const API_URL = (process.env.API_URL || 'http://localhost:4000').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

interface Opts {
  /** Seconds to cache a public response on the Next.js server. Omit for per-request data. */
  revalidate?: number;
  /** Forward the visitor's session cookie. Default true for non-cached requests. */
  auth?: boolean;
}

/** Server-side fetch to the API. Forwards the session cookie so privacy rules apply to the right viewer. */
export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' };
  const auth = opts.auth ?? opts.revalidate === undefined;
  if (auth) {
    const c = await cookies();
    const cookieHeader = c.getAll().map((x) => `${x.name}=${x.value}`).join('; ');
    if (cookieHeader) headers.cookie = cookieHeader;
  }
  const res = await fetch(`${API_URL}${path}`, {
    headers,
    ...(opts.revalidate !== undefined ? { next: { revalidate: opts.revalidate } } : { cache: 'no-store' }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body?.error || `Request failed (${res.status})`, body?.code);
  }
  return res.json();
}

/** Like api() but returns null instead of throwing on 401/403/404. */
export async function apiOrNull<T = any>(path: string, opts: Opts = {}): Promise<T | null> {
  try {
    return await api<T>(path, opts);
  } catch (e) {
    if (e instanceof ApiError && [401, 403, 404].includes(e.status)) return null;
    throw e;
  }
}

export interface SessionUser {
  id: string;
  role: 'client' | 'company' | 'admin';
  name: string;
  email: string;
  permissions: string[];
  companyId: string | null;
  companyStatus: string | null;
  companyRole?: 'owner' | 'member' | null;
  lang?: 'en' | 'hi';
}

export type Lang = 'en' | 'hi';

/** Language chosen with the header switch (cookie bh_lang). English unless the visitor picked Hindi. */
export async function currentLang(): Promise<Lang> {
  const c = await cookies();
  return c.get('bh_lang')?.value === 'hi' ? 'hi' : 'en';
}

export async function currentUser(): Promise<SessionUser | null> {
  const c = await cookies();
  if (!c.get('bh_session')) return null;
  try {
    const r = await api<{ user: SessionUser | null }>('/api/auth/me');
    return r.user;
  } catch {
    return null;
  }
}

export interface SiteInfo {
  site: { siteName: string; tagline: string; contactEmail: string; contactPhone: string; address: string; social: Record<string, string | undefined>; logoUrl: string | null };
  footer: { description: string; columns: { title: string; links: { label: string; href: string }[] }[] };
  landingSkills: { name: string; slug: string }[];
  popularSkills: { name: string; slug: string }[];
  pricing: { pricePerDeveloperPaise: number; refundPercent: number; listingDays: number; gstPercent: number; maxSlotsPerPurchase: number };
  lang: Lang;
  /** Hindi UI strings (nav, footer, common). Absent in English. */
  ui?: { nav: Record<string, string>; footer: { hireByTech: string; hirePrefix: string; hireSuffix: string; rights: string }; common: Record<string, string> } | null;
}

export async function getSiteInfo(): Promise<SiteInfo> {
  const lang = await currentLang();
  const info = await api<SiteInfo>(`/api/public/site${lang === 'hi' ? '?lang=hi' : ''}`, { revalidate: 120 });
  return { ...info, lang: info.lang ?? lang };
}

export async function seoFor(path: string): Promise<{ title?: string | null; description?: string | null; noindex?: boolean } | null> {
  const pages = await api<{ path: string; title: string | null; description: string | null; noindex: boolean }[]>('/api/public/seo/pages', { revalidate: 120 }).catch(() => []);
  return pages.find((p) => p.path === path) ?? null;
}
