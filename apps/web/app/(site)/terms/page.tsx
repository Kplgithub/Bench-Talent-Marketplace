import type { Metadata } from 'next';
import { api } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { LegalBody } from '@/components/legal';

export const metadata: Metadata = { title: 'Terms of Service', alternates: { canonical: `${SITE_URL}/terms` } };

export default async function Page() {
  const legal = await api<any>('/api/public/content/legal', { revalidate: 300 });
  return <LegalBody doc={legal.terms} />;
}
