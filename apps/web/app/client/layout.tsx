import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { api, currentUser, getSiteInfo } from '@/lib/api';
import { AppShell } from '@/components/app-shell';
import { SupportChat } from '@/components/support-chat';

export const metadata: Metadata = { title: 'Client area', robots: { index: false, follow: false } };

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login?next=/client');
  if (user.role !== 'client') redirect(user.role === 'admin' ? '/' : '/company');
  const [info, me, scr] = await Promise.all([getSiteInfo(), api<any>('/api/client/me'), api<any>('/api/client/screening')]);
  const nav = [
    { href: '/client', label: 'Overview', exact: true },
    { href: '/client/shortlist', label: 'Shortlist', count: me.counts.shortlisted },
    { href: '/client/chats', label: 'Chats', count: me.counts.unread },
    { href: '/client/requirements', label: 'Requirements', count: me.counts.newProposals },
    { href: '/client/compare', label: 'Compare' },
    ...(scr.enabled ? [{ href: '/client/screening', label: 'Screening' }] : []),
    { href: '/client/searches', label: 'Saved searches' },
    { href: '/client/reviews', label: 'My reviews', count: me.counts.reviewRequests },
    { href: '/client/settings', label: 'Settings' },
  ];
  return (
    <AppShell brand={info.site.siteName} logoUrl={info.site.logoUrl} who={user.name} sub={me.profile.companyName || 'Client account'} nav={nav}>
      {children}
      <SupportChat />
    </AppShell>
  );
}
