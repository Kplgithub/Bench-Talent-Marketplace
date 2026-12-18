import type { MetadataRoute } from 'next';
import { api } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { SOLUTIONS } from '@/lib/solutions';
import { FREE_RESOURCES } from '@benchhire/shared';

// Rendered per request so a build without a running API never bakes an empty sitemap. Data is at most a few seconds old, the same as the pages, so the sitemap never lists a page that has just turned noindex.
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await api<{ skills: string[]; places?: string[]; skillCities?: string[]; skillStates?: string[]; levelCities?: string[]; companies: string[]; excluded: string[] }>('/api/public/seo/sitemap', { revalidate: 10 }).catch(() => ({ skills: [] as string[], places: [] as string[], skillCities: [] as string[], skillStates: [] as string[], levelCities: [] as string[], companies: [] as string[], excluded: [] as string[] }));
  const blog = await api<{ posts: { slug: string; updatedAt: string }[] }>('/api/public/blog/sitemap', { revalidate: 600 }).catch(() => ({ posts: [] }));
  const excluded = new Set(data.excluded);
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/search`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/companies`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/for-companies`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/pricing`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/reviews`, lastModified: now, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${SITE_URL}/how-it-works`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/about`, lastModified: now, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${SITE_URL}/contact`, lastModified: now, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${SITE_URL}/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${SITE_URL}/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${SITE_URL}/refund-policy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/cookies`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${SITE_URL}/blog`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE_URL}/resources`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    ...FREE_RESOURCES.map((r) => ({ url: `${SITE_URL}/resources/${r.slug}`, lastModified: now, changeFrequency: 'monthly' as const, priority: 0.7 })),
    ...blog.posts.map((p) => ({ url: `${SITE_URL}/blog/${p.slug}`, lastModified: new Date(p.updatedAt), changeFrequency: 'monthly' as const, priority: 0.6 })),
    ...SOLUTIONS.map((s) => ({ url: `${SITE_URL}/solutions/${s.slug}`, lastModified: now, changeFrequency: 'monthly' as const, priority: 0.7 })),
    { url: `${SITE_URL}/solutions/rate-calculator`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    ...['junior', 'mid-level', 'senior'].map((l) => ({ url: `${SITE_URL}/hire/level/${l}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...data.skills.map((s) => ({ url: `${SITE_URL}/hire/${s}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.8 })),
    { url: `${SITE_URL}/locations`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    ...(data.places ?? []).map((p) => ({ url: `${SITE_URL}/hire-developers-in/${p}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...(data.skillStates ?? []).map((p) => ({ url: `${SITE_URL}/hire/${p}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...(data.levelCities ?? []).map((p) => ({ url: `${SITE_URL}/hire/level/${p}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...(data.skillCities ?? []).map((p) => ({ url: `${SITE_URL}/hire/${p}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...data.companies.map((c) => ({ url: `${SITE_URL}/companies/${c}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.6 })),
  ];
  return entries.filter((e) => !excluded.has(e.url.replace(SITE_URL, '') || '/'));
}
