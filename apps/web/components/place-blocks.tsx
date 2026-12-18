import Link from 'next/link';
import { CompanyMark, VerifiedTick } from './home-v3';

/** Pieces shared by the city, state and skill-in-city pages. */

export interface PlaceCompany { name: string; slug: string; verified: boolean; hasLogo: boolean; location: string | null; rating: number; reviews: number }
export interface Levels { junior: number; mid: number; senior: number }

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;

export function HeroStats({ items }: { items: { label: string; value: string | number; unit?: string }[] }) {
  return (
    <dl className="pl-stats">
      {items.map((it) => (
        <div key={it.label} className="pl-stat">
          <dt>{it.label}</dt>
          <dd>{it.value}{it.unit && <small>{it.unit}</small>}</dd>
        </div>
      ))}
    </dl>
  );
}

export function LevelMix({ levels }: { levels: Levels }) {
  const total = levels.junior + levels.mid + levels.senior;
  const rows = [
    { label: 'Junior (0-2 yrs)', n: levels.junior },
    { label: 'Mid-level (2-5 yrs)', n: levels.mid },
    { label: 'Senior (5+ yrs)', n: levels.senior },
  ];
  return (
    <div className="pl-levels">
      {rows.map((r) => (
        <div key={r.label} className="pl-level">
          <span>{r.label}</span>
          <span className="pl-level-bar" aria-hidden="true"><span style={{ width: `${total ? Math.round((r.n / total) * 100) : 0}%` }} /></span>
          <strong>{r.n}</strong>
        </div>
      ))}
    </div>
  );
}

export function CompanyList({ companies }: { companies: PlaceCompany[] }) {
  return (
    <ul className="pl-cos">
      {companies.map((c) => (
        <li key={c.slug}>
          <Link href={`/companies/${c.slug}`} className="pl-co">
            <CompanyMark c={c} size={44} />
            <span>
              <strong>{c.name}{c.verified && <VerifiedTick label="Verified company" />}</strong>
              <small>{c.reviews > 0 ? `${c.rating.toFixed(1)} rating · ${plural(c.reviews, 'review')}` : c.location ?? 'Approved IT company'}</small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function SkillChips({ skills, href }: { skills: { name: string; slug: string; count: number }[]; href: (slug: string) => string }) {
  return (
    <ul className="pl-skills">
      {skills.map((s) => (
        <li key={s.slug}><Link href={href(s.slug)}>{s.name} <em>{s.count}</em></Link></li>
      ))}
    </ul>
  );
}

/** Cards for cities: linked when the city has companies, plain text otherwise. */
export function CityCards({ cities }: { cities: { slug: string; name: string; companies: number; developers: number }[] }) {
  return (
    <ul className="pl-cities">
      {cities.map((c) => (
        <li key={c.slug}>
          {c.companies > 0 ? (
            <Link href={`/hire-developers-in/${c.slug}`} className="pl-city">
              <strong>Developers in {c.name}</strong>
              <small>{plural(c.developers, 'developer')} · {plural(c.companies, 'company', 'companies')}</small>
            </Link>
          ) : (
            <span className="pl-city is-empty"><strong>{c.name}</strong><small>No companies listed yet</small></span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function FaqList({ faq }: { faq: { q: string; a: string }[] }) {
  return (
    <div className="faq" style={{ marginTop: 24 }}>
      {faq.map((f) => <details key={f.q}><summary>{f.q}</summary><div className="answer">{f.a}</div></details>)}
    </div>
  );
}
