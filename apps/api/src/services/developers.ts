import { profileScore } from './company';
import type { Viewer } from '@benchhire/shared';
import { q } from '../lib/db';
import { hoursOf, interviewHoursSummary } from './interviews';

/** Fields a visitor may see. Everything else is removed in the API, not only hidden in the page. */
export function availabilityOf(d: any) {
  return {
    availableFrom: d.available_from ?? null,
    engagement: d.engagement ?? 'full-time',
    availableNow: !d.available_from || new Date(d.available_from).getTime() <= Date.now(),
  };
}

export function ratesOf(d: any) {
  return { monthlyPaise: d.rate_monthly_paise ?? null, hourlyPaise: d.rate_hourly_paise ?? null };
}

/** Intro video as the viewer gets it: an outside link, or our own stream URL for an uploaded file. */
export function introVideoOf(d: any, streamBase: string) {
  if (d.intro_video_url) return { kind: 'link' as const, url: d.intro_video_url as string };
  if (d.intro_video_key) return { kind: 'file' as const, url: `${streamBase}/${d.id}/intro-video` };
  return null;
}

export function devForVisitor(d: any, matchPercent?: number) {
  return {
    id: d.id,
    name: d.name,
    expMonths: d.exp_months,
    skills: (d.skills ?? []).map((s: any) => ({ name: s.name, years: s.years })),
    verified: !!d.verified,
    featured: !!d.featured,
    availability: availabilityOf(d),
    rates: ratesOf(d),
    ...(matchPercent !== undefined ? { matchPercent } : {}),
  };
}

const norm = (x: string) => String(x ?? '').toLowerCase().replace(/\b(pvt|private|ltd|limited|llp|inc|technologies|technology|tech|solutions|labs|softworks|software|digital|it|services)\b/g, '').replace(/[^a-z0-9]/g, '');

/** Until the company approves, the current job (and any job at the listing company) does not name the employer. */
function maskEmployer(work: any[], company: any) {
  const own = company?.name ? norm(company.name) : '';
  return work.map((w) => {
    const e = norm(w.employer);
    const sameCompany = !!own && !!e && (e.includes(own) || own.includes(e));
    const current = !w.to || /present|current|now/i.test(String(w.to));
    return sameCompany || current ? { ...w, employer: null, employerHidden: true } : w;
  });
}

export function devForClient(d: any, company: any, matchPercent?: number, revealed = true) {
  return {
    ...devForVisitor(d, matchPercent),
    platformId: d.platform_id,
    peid: d.peid,
    roleTitle: d.role_title,
    education: d.education ?? [],
    workExperience: revealed ? d.work_experience ?? [] : maskEmployer(d.work_experience ?? [], company),
    // Projects can show which company or end client the developer worked for, so they stay hidden until the company approves.
    projects: revealed ? d.projects ?? [] : [],
    projectCount: (d.projects ?? []).length,
    projectsHidden: !revealed,
    status: d.status,
    skillTest: d.skill_test_url ? { url: d.skill_test_url, note: d.skill_test_note } : null,
    interviewHours: interviewHoursSummary(d),
    introVideo: introVideoOf(d, '/api/client/developers'),
    companyRevealed: revealed,
    company: !company
      ? null
      : !revealed
        ? { ratingAvg: Number(company.rating_avg), reviewCount: company.review_count, verified: company.verified, featured: !!(company.featured_until && new Date(company.featured_until).getTime() > Date.now()) }
        : { id: company.id, name: company.name, slug: company.slug, contactPerson: company.contact_person, ratingAvg: Number(company.rating_avg), reviewCount: company.review_count, verified: company.verified, featured: !!(company.featured_until && new Date(company.featured_until).getTime() > Date.now()) },
  };
}

/**
 * Profile page for a visitor who is not signed in: what the developer knows and how ready they are,
 * but nothing that tells which company employs them. Work history, education and projects are only counted.
 */
export function devForPublicProfile(d: any, company: any) {
  return {
    ...devForVisitor(d),
    roleTitle: d.role_title,
    status: d.status,
    loginRequired: true,
    hasIntroVideo: !!(d.intro_video_url || d.intro_video_key),
    counts: { workExperience: (d.work_experience ?? []).length, education: (d.education ?? []).length, projects: (d.projects ?? []).length },
    company: company ? { ratingAvg: Number(company.rating_avg), reviewCount: company.review_count, verified: company.verified } : null,
  };
}

export function devForOwner(d: any) {
  return {
    id: d.id,
    platformId: d.platform_id,
    peid: d.peid,
    name: d.name,
    email: d.email,
    roleTitle: d.role_title,
    expMonths: d.exp_months,
    skills: d.skills ?? [],
    education: d.education ?? [],
    workExperience: d.work_experience ?? [],
    projects: d.projects ?? [],
    hasResume: !!d.resume_key,
    status: d.status,
    verified: !!d.verified,
    availability: availabilityOf(d),
    rates: ratesOf(d),
    skillTest: d.skill_test_url ? { url: d.skill_test_url, note: d.skill_test_note } : null,
    interviewHours: hoursOf(d),
    verification: { status: d.verified ? 'verified' : (d.verify_status === 'verified' ? 'none' : d.verify_status ?? 'none'), idName: d.verify_id_name ?? null, hasId: !!d.verify_id_key, note: d.verify_note ?? null, adminNote: d.verify_admin_note ?? null, submittedAt: d.verify_submitted_at ?? null, verifiedAt: d.verified_at ?? null },
    introVideo: introVideoOf(d, '/api/company/developers'),
    profileComplete: d.profile_complete,
    featuredUntil: d.featured_until && new Date(d.featured_until).getTime() > Date.now() ? d.featured_until : null,
    profileScore: d.company_completeness !== undefined ? profileScore(d, { verified: d.company_verified, completeness: d.company_completeness }) : undefined,
    peidInvitedAt: d.peid_invited_at,
    hiredAt: d.hired_at,
    createdAt: d.created_at,
    updatedAt: d.updated_at,
    listing: d.slot_ends_at ? { startsAt: d.slot_starts_at, endsAt: d.slot_ends_at } : null,
  };
}

export function serializeDeveloper(viewer: Viewer, d: any, company: any, opts: { isOwner: boolean; matchPercent?: number; revealed?: boolean }) {
  if (opts.isOwner) return devForOwner(d);
  if (viewer === 'client' || viewer === 'admin') return devForClient(d, company, opts.matchPercent, viewer === 'admin' || (opts.revealed ?? false));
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
