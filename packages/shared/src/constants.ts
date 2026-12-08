export const ROLES = ['client', 'company', 'admin'] as const;
export type Role = (typeof ROLES)[number];
export type Viewer = 'visitor' | Role;

export const COMPANY_STATUSES = ['pending', 'approved', 'rejected', 'suspended'] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];

export const DEVELOPER_STATUSES = ['draft', 'listed', 'hidden', 'hired', 'removed'] as const;
export type DeveloperStatus = (typeof DEVELOPER_STATUSES)[number];

export const ADMIN_PERMISSIONS = [
  'companies', 'developers', 'clients', 'reviews', 'chats', 'skills',
  'content', 'seo', 'emails', 'settings', 'admins', 'billing', 'blog', 'reports',
] as const;
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

export const EXPERIENCE_LEVELS = [
  { slug: 'junior', label: 'Junior', minYears: 0, maxYears: 2 },
  { slug: 'mid-level', label: 'Mid-level', minYears: 2, maxYears: 5 },
  { slug: 'senior', label: 'Senior', minYears: 5, maxYears: 50 },
] as const;

export const ENGAGEMENTS = ['full-time', 'part-time', 'both'] as const;
export type Engagement = (typeof ENGAGEMENTS)[number];

export const LANGS = ['en', 'hi'] as const;
export type Lang = (typeof LANGS)[number];
