/** Company team roles and what each role can open. Used by the API (to block) and the web app (to hide). */
export const COMPANY_ROLES = ['owner', 'manager', 'hr'] as const;
export type CompanyRole = (typeof COMPANY_ROLES)[number];

export const COMPANY_ROLE_LABELS: Record<CompanyRole, string> = { owner: 'Owner', manager: 'Manager', hr: 'HR' };

/** Parts of the company area that can be limited by role. Overview, inbox and settings are open to everyone. */
export type CompanyArea = 'developers' | 'requests' | 'requirements' | 'billing' | 'analytics' | 'reviews' | 'profile' | 'team';

const ALL: CompanyArea[] = ['developers', 'requests', 'requirements', 'billing', 'analytics', 'reviews', 'profile', 'team'];

export const COMPANY_ROLE_AREAS: Record<CompanyRole, CompanyArea[]> = {
  owner: ALL,
  manager: ALL.filter((a) => a !== 'team'),
  hr: ['developers', 'requests', 'requirements', 'billing'],
};

export const COMPANY_ROLE_DESCRIPTIONS: Record<CompanyRole, string> = {
  owner: 'Everything, including adding and removing team members.',
  manager: 'Everything except the team: developers, shortlists, chats, requirements, payments, analytics, reviews and the company profile.',
  hr: 'Developers, shortlists, chats, requirements and payments. No analytics, reviews, company profile or team.',
};

/** Older accounts stored 'member'; treat it as manager. */
export function normalizeCompanyRole(role: string | null | undefined): CompanyRole {
  if (role === 'owner' || role === 'hr' || role === 'manager') return role;
  return 'manager';
}

export function companyRoleCan(role: string | null | undefined, area: CompanyArea): boolean {
  return COMPANY_ROLE_AREAS[normalizeCompanyRole(role)].includes(area);
}
