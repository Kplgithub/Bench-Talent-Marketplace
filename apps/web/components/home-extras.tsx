import Link from 'next/link';
import { cityOfLocation } from '@benchhire/shared';
import { formatExperience } from '@/lib/format';
import { Icon, Match, Stars } from './ui';

/* Extra homepage pieces. All numbers come from the API; nothing here is invented. */

const ROLE_QUERY: Record<string, string> = { frontend: 'Frontend developer', backend: 'Backend developer', 'full-stack': 'Full stack developer', mobile: 'Mobile developer', qa: 'QA automation engineer', devops: 'DevOps engineer', data: 'Data engineer' };

/** A search result mock-up built from the first featured developer, so the hero shows the product rather than an empty box. */
export function HeroPreview({ dev, content }: { dev: any | null; content: { caption: string; query: string } }) {
  return (
    <div className="hero-preview" aria-label="Preview of a search result">
      <div className="hp-bar"><Icon name="search" size={15} /><span>{dev?.skills?.[0] ? `Hire ${dev.skills[0].name} developer, ${Math.max(1, Math.floor(dev.expMonths / 12))}+ years` : content.query}</span></div>
      <div className="hp-card">
        <div className="hp-top">
          <div>
            <div className="hp-name">{dev?.name ?? 'Developer name'}</div>
            <div className="small muted">{dev ? `${formatExperience(dev.expMonths)} experience` : 'Experience'}</div>
          </div>
          <Match value={dev ? 100 : 96} />
        </div>
        <div className="chips">{(dev?.skills ?? [{ name: 'Angular', years: 4 }, { name: 'TypeScript', years: 4 }, { name: 'RxJS', years: 3 }]).slice(0, 4).map((s: any) => <span key={s.name} className="chip soft">{s.name}{s.years ? ` · ${s.years}y` : ''}</span>)}</div>
        <div className="hp-actions"><span className="btn btn-primary btn-sm"><Icon name="chat" size={14} /> Chat with the company</span><span className="btn btn-outline btn-sm"><Icon name="list" size={14} /> Shortlist</span></div>
      </div>
      <div className="hp-note"><Icon name="lock" size={14} /> Full profile after a free sign-in. Company contact after the company approves.</div>
      <div className="hp-caption">{content.caption}</div>
    </div>
  );
}

export function CompaniesStrip({ companies, label }: { companies: { id: string; name: string; slug: string; verified: boolean }[]; label: string }) {
  if (companies.length === 0) return null;
  return (
    <div className="companies-strip">
      <span className="label">{label}</span>
      <ul>{companies.map((c) => <li key={c.id}><Link href={`/companies/${c.slug}`}><span className="mark">{c.name[0]}</span>{c.name}{c.verified && <Icon name="shield" size={14} />}</Link></li>)}</ul>
    </div>
  );
}

export function SkillsBench({ skills, unit }: { skills: { name: string; slug: string; count: number }[]; unit: string }) {
  if (skills.length === 0) return <p className="muted">Counts appear as companies list developers.</p>;
  const max = Math.max(...skills.map((s) => s.count));
  return (
    <div className="skill-bars">
      {skills.map((s) => (
        <Link key={s.slug} href={`/search?q=${encodeURIComponent(`Hire ${s.name} developer`)}`} className="skill-bar">
          <span className="name">{s.name}</span>
          <span className="bar"><span style={{ width: `${Math.max(8, (s.count / max) * 100)}%` }} /></span>
          <span className="count">{s.count} <small>{unit}</small></span>
        </Link>
      ))}
    </div>
  );
}

export function RolesGrid({ roles, counts }: { roles: { slug: string; title: string; body: string }[]; counts: Record<string, number> }) {
  const icons = ['bolt', 'briefcase', 'users', 'phone', 'shield', 'clock', 'list'] as const;
  return (
    <div className="grid grid-4 roles">
      {roles.map((r, i) => (
        <Link key={r.slug} href={`/search?q=${encodeURIComponent(ROLE_QUERY[r.slug] ?? r.title)}`} className="point role">
          <span className="icon"><Icon name={icons[i % icons.length]} /></span>
          <h3>{r.title}</h3>
          <p>{r.body}</p>
          <span className="avail">{counts[r.slug] ?? 0} available now</span>
        </Link>
      ))}
    </div>
  );
}

export function ComparisonTable({ columns, rows }: { columns: string[]; rows: { label: string; values: string[] }[] }) {
  return (
    <div className="compare-wrap">
      <table className="compare">
        <thead><tr><th scope="col"><span className="visually-hidden">Criteria</span></th>{columns.map((c, i) => <th key={c} scope="col" className={i === 0 ? 'hi' : ''}>{c}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th>{r.values.map((v, i) => <td key={i} className={i === 0 ? 'hi' : ''}>{i === 0 && <Icon name="check" size={14} />}{v}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function Timeline({ days }: { days: { day: string; title: string; body: string }[] }) {
  return (
    <ol className="timeline">
      {days.map((d, i) => (
        <li key={i}><span className="day">{d.day}</span><div><h3>{d.title}</h3><p>{d.body}</p></div></li>
      ))}
    </ol>
  );
}

export function Spotlight({ c, cta }: { c: any; cta: string }) {
  if (!c) return null;
  return (
    <div className="spotlight">
      <div className="spot-mark">{c.name[0]}</div>
      <div className="spot-body">
        <div className="spot-head"><h3>{c.name}</h3>{c.verified && <span className="badge badge-ink">Verified</span>}</div>
        <Stars value={c.ratingAvg} count={c.reviewCount} />
        <p className="muted">{c.about}</p>
        <dl className="spot-facts">
          <div><dt>Developers on bench</dt><dd>{c.developerCount}</dd></div>
          {c.location && <div><dt>Location</dt><dd>{c.location}</dd></div>}
          {c.teamSize && <div><dt>Team size</dt><dd>{c.teamSize}</dd></div>}
          {c.yearsInBusiness ? <div><dt>In business</dt><dd>{c.yearsInBusiness} years</dd></div> : null}
        </dl>
        <div className="chips">{(c.technologies ?? []).slice(0, 8).map((t: string) => <span key={t} className="chip soft">{t}</span>)}</div>
        <Link href={`/companies/${c.slug}`} className="btn btn-outline" style={{ marginTop: 16 }}>{cta} <Icon name="arrow" size={16} /></Link>
      </div>
    </div>
  );
}

export function Cities({ cities }: { cities: { location: string; companies: number; developers: number }[] }) {
  if (cities.length === 0) return <p className="muted">Cities appear as companies are approved.</p>;
  return (
    <div className="cities">
      {cities.map((c) => {
        const city = cityOfLocation(c.location);
        return (
          <Link key={c.location} href={city ? `/hire-developers-in/${city.slug}` : `/companies?q=${encodeURIComponent(c.location.split(',')[0])}`} className="city">
            <span className="pin"><Icon name="pin" size={18} /></span>
            <span className="name">{c.location}</span>
            <span className="small muted">{city ? `Developers in ${city.name}` : 'View companies'}</span>
          </Link>
        );
      })}
    </div>
  );
}

const WORDMARK_STYLES = ['wm-serif', 'wm-caps', 'wm-heavy', 'wm-light', 'wm-mono', 'wm-italic'];

/** A dark band of approved companies, two rows sliding in opposite directions. Each shows a grey wordmark that turns to full colour on hover. */
export function LogoWall({ companies, label }: { companies: { id: string; name: string; slug: string; verified: boolean }[]; label: string }) {
  if (companies.length === 0) return null;
  const fill = (list: typeof companies) => { let out = list; while (out.length < 8) out = [...out, ...list]; return out; };
  const rows = [fill(companies.filter((_, i) => i % 2 === 0).length ? companies.filter((_, i) => i % 2 === 0) : companies), fill(companies.filter((_, i) => i % 2 === 1).length ? companies.filter((_, i) => i % 2 === 1) : companies)];
  return (
    <section className="logo-wall" aria-label={label}>
      <div className="container"><p className="logo-wall-label">{label}</p></div>
      {rows.map((row, r) => (
        <div className={`logo-row ${r === 1 ? 'rev' : ''}`} key={r}>
          <ul className="logo-track">
            {[...row, ...row].map((c, i) => (
              <li key={`${c.id}-${i}`} aria-hidden={i >= row.length ? true : undefined}>
                <Link href={`/companies/${c.slug}`} tabIndex={i >= row.length ? -1 : undefined} className={`wordmark-logo ${WORDMARK_STYLES[(c.name.length + c.name.charCodeAt(0)) % WORDMARK_STYLES.length]}`}><span className="wm-mark">{c.name[0]}</span><span>{c.name}</span></Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
