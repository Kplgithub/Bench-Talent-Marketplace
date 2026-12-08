import type { Metadata } from 'next';
import { api } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { LegalBody } from '@/components/legal';

export const metadata: Metadata = { title: 'Cookie notice', alternates: { canonical: `${SITE_URL}/cookies` } };

export default async function Page() {
  const legal = await api<any>('/api/public/content/legal', { revalidate: 300 });
  return <LegalBody doc={legal.cookies} />;
}
