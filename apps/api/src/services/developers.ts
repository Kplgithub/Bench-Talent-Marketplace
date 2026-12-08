import type { Viewer } from '@benchhire/shared';
import { q } from '../lib/db';

/** Fields a visitor may see. Everything else is removed in the API, not only hidden in the page. */
export function devForVisitor(d: any, matchPercent?: number) {
  return {
    id: d.id,
    name: d.name,
    expMonths: d.exp_months,
    skills: (d.skills ?? []).map((s: any) => ({ name: s.name, years: s.years })),
    ...(matchPercent !== undefined ? { matchPercent } : {}),
  };
}

export function devForClient(d: any, company: any, matchPercent?: number) {
  return {
    ...devForVisitor(d, matchPercent),
    platformId: d.platform_id,
    peid: d.peid,
    roleTitle: d.role_title,
    education: d.education ?? [],
    workExperience: d.work_experience ?? [],
    projects: d.projects ?? [],
    status: d.status,
    company: company
      ? { id: company.id, name: company.name, slug: company.slug, contactPerson: company.contact_person, ratingAvg: Number(company.rating_avg), reviewCount: company.review_count, verified: company.verified }
      : null,
  };
}

export function devForOwner(d: any) {
  return {
    id: d.id,
    platformId: d.platform_id,
    peid: d.peid,
    name: d.name,
    mobile: d.mobile,
    email: d.email,
    roleTitle: d.role_title,
    expMonths: d.exp_months,
    skills: d.skills ?? [],
    education: d.education ?? [],
    workExperience: d.work_experience ?? [],
    projects: d.projects ?? [],
    hasResume: !!d.resume_key,
    status: d.status,
    profileComplete: d.profile_complete,
    peidInvitedAt: d.peid_invited_at,
    hiredAt: d.hired_at,
    createdAt: d.created_at,
    updatedAt: d.updated_at,
    listing: d.slot_ends_at ? { startsAt: d.slot_starts_at, endsAt: d.slot_ends_at } : null,
  };
}

export function serializeDeveloper(viewer: Viewer, d: any, company: any, opts: { isOwner: boolean; matchPercent?: number }) {
  if (opts.isOwner) return devForOwner(d);
  if (viewer === 'client' || viewer === 'admin') return devForClient(d, company, opts.matchPercent);
  return devForVisitor(d, opts.matchPercent);
}

/** Public-search visibility: listed, company approved. */
export const VISIBLE_DEV_SQL = `d.status = 'listed' AND c.status = 'approved'`;

export async function refreshSearchVector(devId: string) {
  await q(
    `UPDATE developers SET search_tsv =
        setweight(to_tsvector('simple', coalesce(role_title,'')), 'A') ||
        setweight(to_tsvector('simple', coalesce((SELECT string_agg(x->>'name', ' ') FROM jsonb_array_elements(skills) x), '')), 'A') ||
        setweight(to_tsvector('simple', coalesce(name,'')), 'B') ||
        setweight(to_tsvector('simple', coalesce((SELECT string_agg((x->>'name') || ' ' || coalesce(x->>'description',''), ' ') FROM jsonb_array_elements(projects) x), '')), 'C')
      WHERE id = $1`,
    [devId],
  );
}
