import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { api, currentUser, getSiteInfo } from '@/lib/api';
import { AppShell } from '@/components/app-shell';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login?next=/admin');
  if (user.role !== 'admin') redirect(user.role === 'company' ? '/company' : '/client');
  const [info, dash] = await Promise.all([getSiteInfo(), api<any>('/api/admin/dashboard')]);
  const can = (p: string) => user.permissions.includes('*') || user.permissions.includes(p);
  const c = dash.counts;
  const nav = [
    { href: '/admin', label: 'Dashboard', exact: true },
    can('companies') && { href: '/admin/companies', label: 'Companies', count: c.pending_companies },
    can('developers') && { href: '/admin/developers', label: 'Developers' },
    can('clients') && { href: '/admin/clients', label: 'Clients' },
    can('reviews') && { href: '/admin/reviews', label: 'Reviews', count: c.pending_reviews },
    can('reviews') && { href: '/admin/review-sites', label: 'Review sites', count: c.pending_review_sources },
    can('chats') && { href: '/admin/chats/all', label: 'Chats', count: c.reported_chats },
    can('chats') && { href: '/admin/chat-alerts', label: 'Chat alerts', count: c.open_chat_alerts },
    can('skills') && { href: '/admin/skills', label: 'Skills & synonyms' },
    can('blog') && { href: '/admin/blog', label: 'Blog' },
    can('content') && { href: '/admin/content', label: 'Website content' },
    can('content') && { href: '/admin/homepage-logos', label: 'Homepage logos' },
    can('content') && { href: '/admin/messages', label: 'Contact messages' },
    can('seo') && { href: '/admin/seo', label: 'SEO' },
    can('emails') && { href: '/admin/emails', label: 'Email templates' },
    can('billing') && { href: '/admin/billing', label: 'Plans & payments', count: c.failed_refunds },
    can('reports') && { href: '/admin/reports', label: 'Reports' },
    can('companies') && { href: '/admin/verifications', label: 'Verifications', count: c.pending_verifications },
    can('companies') && { href: '/admin/screenings', label: 'Screenings', count: c.pending_screenings },
    can('settings') && { href: '/admin/settings', label: 'Settings' },
    can('admins') && { href: '/admin/admins', label: 'Admin users' },
  ].filter(Boolean) as { href: string; label: string; count?: number; exact?: boolean }[];
  return (
    <AppShell brand={info.site.siteName} logoUrl={info.site.logoUrl} who="Admin panel" sub={user.name} nav={nav}>
      {children}
    </AppShell>
  );
}
