import Link from 'next/link';
import { formatDate, formatExperience, formatINR, levelLabel } from '@/lib/format';
import { Icon, Match, Stars } from './ui';

export interface DevSummary {
  id: string;
  name: string;
  expMonths: number;
  skills: { name: string; years: number }[];
  matchPercent?: number;
  roleTitle?: string;
  company?: { name: string; slug: string; contactPerson?: string; ratingAvg?: number; reviewCount?: number; verified?: boolean; featured?: boolean } | null;
  available?: boolean;
  verified?: boolean;
  featured?: boolean;
  availability?: { availableFrom: string | null; engagement: 'full-time' | 'part-time' | 'both'; noticeDays: number; availableNow: boolean } | null;
  rates?: { monthlyPaise: number | null; hourlyPaise: number | null } | null;
}

export function availabilityText(a: DevSummary['availability']): string {
  if (!a) return '';
  const when = a.availableNow ? 'Available now' : `From ${formatDate(a.availableFrom)}`;
  const eng = a.engagement === 'both' ? 'full or part-time' : a.engagement;
  return `${when} · ${eng}${a.noticeDays ? ` · ${a.noticeDays}-day notice` : ''}`;
}

/** Developer card. Visitors see name, experience, skills and match score only. Clicking opens the profile (login required). */
export function DevCard({ d, label }: { d: DevSummary; label?: string }) {
  return (
    <Link href={`/developers/${d.id}`} className="dev-card">
      {(label || d.featured) && <span className="badge badge-copper" style={{ position: 'absolute', top: -10, left: 16 }}>{label ?? 'Featured'}</span>}
      <div className="top">
        <div>
          <p className="name">{d.name}{d.verified && <span className="verified-mark" title="Verified by the platform"><Icon name="shield" size={13} /> Verified</span>}</p>
          <div className="role">{d.roleTitle ?? `${levelLabel(d.expMonths)} developer`}</div>
        </div>
        {d.matchPercent !== undefined && <Match value={d.matchPercent} />}
      </div>
      <div className="meta">
        <span><strong style={{ color: 'var(--ink)' }}>{formatExperience(d.expMonths)}</strong> experience</span>
        {d.company && <span>{d.company.name}</span>}
        {d.available === false && <span className="badge badge-grey">No longer listed</span>}
      </div>
      {(d.availability || d.rates?.monthlyPaise) && (
        <div className="meta" style={{ marginTop: 2 }}>
          {d.availability && <span className={d.availability.availableNow ? 'avail now' : 'avail'}>{availabilityText(d.availability)}</span>}
          {d.rates?.monthlyPaise ? <span><strong style={{ color: 'var(--ink)' }}>{formatINR(d.rates.monthlyPaise)}</strong>/month</span> : null}
        </div>
      )}
      <div className="chips">
        {d.skills.slice(0, 6).map((s) => (
          <span key={s.name} className="chip soft">{s.name}{s.years ? ` · ${s.years}y` : ''}</span>
        ))}
        {d.skills.length > 6 && <span className="chip soft">+{d.skills.length - 6}</span>}
      </div>
    </Link>
  );
}

export interface CompanySummary {
  id: string;
  name: string;
  slug: string;
  ratingAvg: number;
  reviewCount: number;
  verified: boolean;
  technologies: string[];
  developerCount: number;
  location?: string | null;
  hasLogo?: boolean;
  featured?: boolean;
}

export function CompanyCard({ c }: { c: CompanySummary }) {
  return (
    <Link href={`/companies/${c.slug}`} className="company-card">
      <div className="logo-slot">
        {c.hasLogo ? <img src={`/api/public/companies/${c.slug}/logo`} alt={`${c.name} logo`} loading="lazy" /> : c.name.charAt(0)}
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.15rem', color: 'var(--ink)' }}>{c.name}</strong>
          {c.verified && <span className="badge badge-ink"><Icon name="shield" size={12} /> Verified</span>}
          {c.featured && <span className="badge badge-copper">Featured</span>}
        </div>
        <div style={{ margin: '4px 0 8px' }}><Stars value={c.ratingAvg} count={c.reviewCount} /></div>
        <div className="small muted" style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <span>{c.developerCount} developer{c.developerCount === 1 ? '' : 's'} on bench</span>
          {c.location && <span>{c.location}</span>}
        </div>
        {c.technologies.length > 0 && (
          <div className="chips" style={{ marginTop: 10 }}>
            {c.technologies.slice(0, 5).map((t) => <span key={t} className="chip soft">{t}</span>)}
          </div>
        )}
      </div>
    </Link>
  );
}
