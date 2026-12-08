import { BRAND_NAME } from '@benchhire/shared';
import { one, q } from '../lib/db';
import { getSetting, SiteSettings } from '../lib/settings';
import { DEFAULT_FAQ, DEFAULT_FOOTER, DEFAULT_HOME, DEFAULT_LEGAL, DEFAULT_TESTIMONIALS } from './content-defaults';
import { DEFAULT_FAQ_HI, DEFAULT_HOME_HI, DEFAULT_UI_HI } from './content-hindi';

export const CONTENT_DEFAULTS: Record<string, unknown> = {
  home: DEFAULT_HOME,
  faq: DEFAULT_FAQ,
  footer: DEFAULT_FOOTER,
  testimonials: DEFAULT_TESTIMONIALS,
  legal: DEFAULT_LEGAL,
  home_hi: DEFAULT_HOME_HI,
  faq_hi: DEFAULT_FAQ_HI,
  ui_hi: DEFAULT_UI_HI,
};

export const DEFAULT_SITE: SiteSettings = {
  siteName: BRAND_NAME,
  tagline: 'Hire bench developers from IT companies',
  contactEmail: 'hello@example.com',
  contactPhone: '+91 00000 00000',
  address: 'India',
  social: { linkedin: '', twitter: '', facebook: '', instagram: '', youtube: '' },
  logoUrl: null,
};

export async function getSiteSettings(): Promise<SiteSettings> {
  return getSetting<SiteSettings>('site', DEFAULT_SITE);
}

function deepMerge(base: any, over: any): any {
  if (Array.isArray(base) || Array.isArray(over)) return over ?? base;
  if (base && typeof base === 'object' && over && typeof over === 'object') {
    const out: any = { ...base };
    for (const k of Object.keys(over)) out[k] = deepMerge(base[k], over[k]);
    return out;
  }
  return over === undefined ? base : over;
}

export async function getContent<T = any>(key: string): Promise<T> {
  const row = await one<{ value: any }>('SELECT value FROM site_content WHERE key = $1', [key]);
  const def = CONTENT_DEFAULTS[key];
  if (!row) return def as T;
  return deepMerge(def, row.value) as T;
}

export async function putContent(key: string, value: unknown) {
  await q(
    `INSERT INTO site_content(key, value) VALUES ($1,$2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, JSON.stringify(value)],
  );
}
