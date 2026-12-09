/**
 * Outside review sites a company can link on its profile. The company enters the link, the
 * review count and the rating; an admin opens the link and verifies it before it counts.
 * `hosts` lists the domains a link must point to (subdomains allowed).
 */
export const REVIEW_PLATFORMS = [
  { key: 'clutch', name: 'Clutch', hosts: ['clutch.co'], color: '#17313b' },
  { key: 'goodfirms', name: 'GoodFirms', hosts: ['goodfirms.co'], color: '#1f5fa8' },
  { key: 'google', name: 'Google', hosts: ['google.com', 'g.page', 'goo.gl', 'maps.app.goo.gl', 'g.co'], color: '#3a7bd5' },
  { key: 'accelfied', name: 'Accelfied', hosts: ['accelfied.com', 'accelfied.in'], color: '#7a4a1e' },
  { key: 'trustpilot', name: 'Trustpilot', hosts: ['trustpilot.com'], color: '#0b7a52' },
  { key: 'g2', name: 'G2', hosts: ['g2.com'], color: '#c2410c' },
  { key: 'upwork', name: 'Upwork', hosts: ['upwork.com'], color: '#2f7d32' },
  { key: 'designrush', name: 'DesignRush', hosts: ['designrush.com'], color: '#5b3fa0' },
] as const;

export type ReviewPlatformKey = (typeof REVIEW_PLATFORMS)[number]['key'];
export const REVIEW_PLATFORM_KEYS = REVIEW_PLATFORMS.map((p) => p.key) as unknown as [ReviewPlatformKey, ...ReviewPlatformKey[]];

export function reviewPlatform(key: string) {
  return REVIEW_PLATFORMS.find((p) => p.key === key);
}

/** True when the link is https/http and its host is one of the platform's domains. */
export function linkMatchesPlatform(key: string, url: string): boolean {
  const p = reviewPlatform(key);
  if (!p) return false;
  let u: URL;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  return p.hosts.some((h) => host === h || host.endsWith(`.${h}`) || (h === 'google.com' && /^(www\.)?google\.[a-z.]+$/.test(host)));
}

/** Weighted average: each source's rating counts as many times as it has reviews. */
export function combineRatings(parts: { count: number; rating: number }[]): { total: number; rating: number } {
  let total = 0;
  let sum = 0;
  for (const p of parts) {
    if (p.count > 0 && p.rating > 0) { total += p.count; sum += p.count * p.rating; }
  }
  return { total, rating: total ? Math.round((sum / total) * 100) / 100 : 0 };
}
