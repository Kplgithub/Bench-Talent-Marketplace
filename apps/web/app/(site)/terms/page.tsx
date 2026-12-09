import type { Metadata } from 'next';
import { api } from '@/lib/api';
import { buildMetadata } from '@/lib/seo';
import { LegalBody } from '@/components/legal';

export const metadata: Metadata = buildMetadata({ path: '/terms', title: 'Terms of service', description: 'The rules for using the platform as a client or an IT company: accounts, listings, chats, payments, refunds and reviews.' });

export default async function Page() {
  const legal = await api<any>('/api/public/content/legal', { revalidate: 300 });
  return <LegalBody doc={legal.terms} path="/terms" />;
}
