import './admin.css';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { api, currentUser, getSiteInfo } from '@/lib/api';
import { AppShell } from '@/components/app-shell';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user || user.role !== 'admin') redirect('/login');
  const [info, dash] = await Promise.all([getSiteInfo(), api<any>('/api/admin/dashboard')]);
  const can = (p: string) => user.permissions.includes('*') || user.permissions.includes(p);
  const c = dash.counts;
  const nav = [
    { href: '/admin', label: 'Dashboard', exact: true, icon: 'dashboard', group: 'Overview' },
    can('reports') && { href: '/admin/analytics', label: 'Leads & demand', icon: 'chart', group: 'Overview' },
    can('reports') && { href: '/admin/reports', label: 'Reports', icon: 'chart', group: 'Overview' },
    can('companies') && { href: '/admin/companies', label: 'Companies', count: c.pending_companies, icon: 'building', group: 'Marketplace' },
    can('developers') && { href: '/admin/developers', label: 'Developers', icon: 'code', group: 'Marketplace' },
    can('clients') && { href: '/admin/clients', label: 'Clients', icon: 'users', group: 'Marketplace' },
    can('clients') && { href: '/admin/leads', label: 'Requirement leads', count: c.new_leads, icon: 'inbox', group: 'Marketplace' },
    can('companies') && { href: '/admin/verifications', label: 'Verifications', count: c.pending_verifications, icon: 'shield', group: 'Marketplace' },
    can('developers') && { href: '/admin/developer-verifications', label: 'Developer badges', count: c.pending_dev_verifications, icon: 'shield', group: 'Marketplace' },
    can('clients') && { href: '/admin/replacements', label: 'Replacement guarantee', count: c.open_replacements, icon: 'check', group: 'Marketplace' },
    can('companies') && { href: '/admin/screenings', label: 'Screenings', count: c.pending_screenings, icon: 'check', group: 'Marketplace' },
    can('chats') && { href: '/admin/chats/all', label: 'Chats', count: c.reported_chats, icon: 'chat', group: 'Marketplace' },
    can('chats') && { href: '/admin/support', label: 'Support chat', count: c.support_unread, icon: 'chat', group: 'Marketplace' },
    can('chats') && { href: '/admin/chat-alerts', label: 'Chat alerts', count: c.open_chat_alerts, icon: 'shield', group: 'Marketplace' },
    can('reviews') && { href: '/admin/reviews', label: 'Reviews', count: c.pending_reviews, icon: 'star', group: 'Reviews' },
    can('reviews') && { href: '/admin/review-sites', label: 'Review sites', count: c.pending_review_sources, icon: 'link', group: 'Reviews' },
    can('billing') && { href: '/admin/billing', label: 'Plans & payments', count: c.failed_refunds, icon: 'wallet', group: 'Payments' },
    can('content') && { href: '/admin/content', label: 'Website content', icon: 'page', group: 'Website' },
    can('content') && { href: '/admin/homepage-logos', label: 'Homepage logos', icon: 'image', group: 'Website' },
    can('blog') && { href: '/admin/blog', label: 'Blog', icon: 'pen', group: 'Website' },
    can('seo') && { href: '/admin/seo', label: 'SEO', icon: 'globe', group: 'Website' },
    can('skills') && { href: '/admin/skills', label: 'Skills & synonyms', icon: 'tag', group: 'Website' },
    can('content') && { href: '/admin/messages', label: 'Contact messages', icon: 'inbox', group: 'Website' },
    can('content') && { href: '/admin/resource-leads', label: 'Resource leads', icon: 'mail', group: 'Website' },
    can('emails') && { href: '/admin/emails', label: 'Email templates', icon: 'mail', group: 'Settings' },
    can('settings') && { href: '/admin/settings', label: 'Settings', icon: 'gear', group: 'Settings' },
    can('admins') && { href: '/admin/admins', label: 'Admin users', icon: 'key', group: 'Settings' },
  ].filter(Boolean) as { href: string; label: string; count?: number; exact?: boolean; icon?: string; group?: string }[];
  return (
    <AppShell brand={info.site.siteName} logoUrl={info.site.logoUrl} who="Admin panel" sub={user.name} nav={nav} variant="admin" siteUrl={process.env.PUBLIC_SITE_URL || 'http://localhost:3000'}>
      {children}
    </AppShell>
  );
}
