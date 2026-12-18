import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { api, currentUser, getSiteInfo } from '@/lib/api';
import { AppShell } from '@/components/app-shell';
import { companyRoleCan, COMPANY_ROLE_LABELS, normalizeCompanyRole, type CompanyArea } from '@benchhire/shared';
import { SupportChat } from '@/components/support-chat';

export const metadata: Metadata = { title: 'Company area', robots: { index: false, follow: false } };

export default async function CompanyLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login?next=/company');
  if (user.role !== 'company') redirect(user.role === 'admin' ? '/' : '/client');
  const [info, me] = await Promise.all([getSiteInfo(), api<any>('/api/company/me')]);
  const role = normalizeCompanyRole(me.memberRole);
  const all: { href: string; label: string; exact?: boolean; count?: number; area?: CompanyArea }[] = [
    { href: '/company', label: 'Overview', exact: true },
    { href: '/company/developers', label: 'Developers', count: me.developers.listed, area: 'developers' },
    { href: '/company/requests', label: 'Shortlisted', count: me.pendingRequests, area: 'requests' },
    { href: '/company/inbox', label: 'Inbox', count: me.unreadThreads + me.openOffers },
    { href: '/company/requirements', label: 'Requirements', count: me.matchingRequirements, area: 'requirements' },
    { href: '/company/analytics', label: 'Analytics', area: 'analytics' },
    { href: '/company/billing', label: 'Billing', count: me.slots.available, area: 'billing' },
    { href: '/company/reviews', label: 'Reviews', area: 'reviews' },
    { href: '/company/profile', label: 'Company profile', area: 'profile' },
    { href: '/company/team', label: 'Team', area: 'team' },
    { href: '/company/settings', label: 'Settings' },
  ];
  const nav = all.filter((n) => !n.area || companyRoleCan(role, n.area)).map(({ area: _a, ...n }) => n);
  return (
    <AppShell brand={info.site.siteName} logoUrl={info.site.logoUrl} who={me.company.name} sub={`${user.name} · ${COMPANY_ROLE_LABELS[role]} · ${me.company.status}`} nav={nav}>
      {me.company.status === 'pending' && <div className="notice">Your company is waiting for approval. You can complete your profile and add developers now; they will appear in search once you are approved.</div>}
      {me.company.status === 'rejected' && <div className="notice" style={{ background: 'var(--red-soft)', color: 'var(--red)' }}>Your company was not approved. Check your email for the reason, or contact support.</div>}
      {me.company.status === 'suspended' && <div className="notice" style={{ background: 'var(--red-soft)', color: 'var(--red)' }}>Your company is suspended. Your developers are not visible to clients. Contact support.</div>}
      {children}
      <SupportChat />
    </AppShell>
  );
}
