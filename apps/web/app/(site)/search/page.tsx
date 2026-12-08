import type { Metadata } from 'next';
import { api, currentUser, seoFor } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { SearchResults } from './results';

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  const seo = await seoFor('/search');
  const q = sp.q?.trim();
  return {
    title: q ? `${q}: available bench developers` : seo?.title || 'Find bench developers by skill or job description',
    description: seo?.description || 'Search developers on the bench of approved IT companies. See experience, skills and match score, then chat with the company.',
    alternates: { canonical: `${SITE_URL}/search` },
    robots: q || sp.jd ? { index: false, follow: true } : seo?.noindex ? { index: false } : undefined,
  };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = sp.q?.trim() ?? '';
  const level = sp.level as 'junior' | 'mid-level' | 'senior' | undefined;
  const skill = sp.skill;
  const user = await currentUser();
  const filters = { ...(sp.budget ? { budget: sp.budget } : {}), ...(sp.available ? { available: sp.available } : {}), ...(sp.engagement ? { engagement: sp.engagement } : {}) };
  const initial = sp.jd ? null : await api(`/api/public/search?${new URLSearchParams({ q, limit: '20', ...(level ? { level } : {}), ...(skill ? { skill } : {}), ...filters })}`);
  return (
    <div className="container" style={{ padding: '32px 20px 60px' }}>
      <SearchResults initialQuery={q} initial={initial} jdMode={!!sp.jd} loggedIn={!!user} role={user?.role ?? null} initialFilters={filters} />
    </div>
  );
}
