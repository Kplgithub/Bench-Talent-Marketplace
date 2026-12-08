import { one, q } from '../lib/db';

const PROFILE_FIELDS = ['logo_key', 'about', 'website', 'location', 'team_size', 'years_in_business', 'linkedin_url'] as const;

export function companyCompleteness(c: any): number {
  let filled = 0;
  const total = PROFILE_FIELDS.length + 3;
  for (const f of PROFILE_FIELDS) if (c[f] !== null && c[f] !== undefined && String(c[f]).trim() !== '') filled++;
  if (c.about && String(c.about).length >= 120) filled++;
  if (Array.isArray(c.technologies) && c.technologies.length >= 2) filled++;
  if (c.name && c.contact_person && c.phone && c.work_email) filled++;
  return Math.round((filled / total) * 100);
}

export function developerComplete(d: any): boolean {
  const skills = Array.isArray(d.skills) ? d.skills : [];
  return (
    !!d.name && !!d.role_title && d.exp_months > 0 && skills.length >= 2 &&
    (d.education?.length ?? 0) >= 1 && (d.projects?.length ?? 0) >= 1 &&
    (d.work_experience?.length ?? 0) >= 1 && !!d.resume_key
  );
}

/**
 * Company strength decides ranking among similar matches:
 * profile completeness, review rating, number of reviews, number of complete developer profiles.
 */
export function strengthScore(completeness: number, ratingAvg: number, reviewCount: number, completeDevs: number): number {
  return (
    0.35 * (completeness / 100) +
    0.35 * (reviewCount > 0 ? ratingAvg / 5 : 0) +
    0.15 * Math.min(reviewCount, 20) / 20 +
    0.15 * Math.min(completeDevs, 20) / 20
  );
}

export async function recomputeCompany(companyId: string) {
  const c = await one('SELECT * FROM companies WHERE id = $1', [companyId]);
  if (!c) return;
  const completeness = companyCompleteness(c);
  const r = await one<{ avg: string | null; n: string }>(
    `SELECT AVG(rating)::numeric(3,2) AS avg, COUNT(*) AS n FROM reviews WHERE company_id = $1 AND status = 'approved'`,
    [companyId],
  );
  const d = await one<{ n: string }>(
    `SELECT COUNT(*) AS n FROM developers WHERE company_id = $1 AND profile_complete AND status IN ('listed','hired')`,
    [companyId],
  );
  const rating = Number(r?.avg ?? 0);
  const reviews = Number(r?.n ?? 0);
  const devs = Number(d?.n ?? 0);
  await q(
    `UPDATE companies SET completeness=$2, rating_avg=$3, review_count=$4, complete_dev_count=$5, strength=$6 WHERE id=$1`,
    [companyId, completeness, rating, reviews, devs, strengthScore(completeness, rating, reviews, devs)],
  );
}
