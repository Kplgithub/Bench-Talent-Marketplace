import type { Metadata } from 'next';
import { api } from '@/lib/api';
import { buildMetadata } from '@/lib/seo';
import { LegalBody } from '@/components/legal';

export const metadata: Metadata = buildMetadata({ path: '/privacy', title: 'Privacy policy', description: 'How we collect, use and protect personal data of clients, IT companies and developers on the platform, and the choices you have about it.' });

export default async function Page() {
  const legal = await api<any>('/api/public/content/legal', { revalidate: 300 });
  return <LegalBody doc={legal.privacy} path="/privacy" />;
}
