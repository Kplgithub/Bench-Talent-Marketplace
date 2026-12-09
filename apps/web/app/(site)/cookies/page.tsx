import type { Metadata } from 'next';
import { api } from '@/lib/api';
import { buildMetadata } from '@/lib/seo';
import { LegalBody } from '@/components/legal';

export const metadata: Metadata = buildMetadata({ path: '/cookies', title: 'Cookie notice', description: 'Which cookies the platform uses, why we use them, and how you can control them in your browser.' });

export default async function Page() {
  const legal = await api<any>('/api/public/content/legal', { revalidate: 300 });
  return <LegalBody doc={legal.cookies} path="/cookies" />;
}
