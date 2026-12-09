import Link from 'next/link';
import { formatDate, formatExperience, formatINR, levelLabel } from '@/lib/format';
import { Icon, Stars } from './ui';

/* Homepage building blocks (redesign). All numbers come from the API. */

type IconName = Parameters<typeof Icon>[0]['name'];

const TONES = ['#14213d', '#a35a32', '#2f5d50', '#5b3f7a', '#8a4a28', '#35435f'];
function toneFor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}
function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** Company logo if uploaded, otherwise a coloured monogram. */
export function CompanyMark({ c, size = 44 }: { c: { name: string; slug: string; hasLogo?: boolean }; size?: number }) {
  if (c.hasLogo) return <img className="h-cmark img" src={`/api/public/companies/${c.slug}/logo`} alt="" width={size} height={size} loading="lazy" style={{ width: size, height: size }} />;
  return <span className="h-cmark" aria-hidden="true" style={{ width: size, height: size, background: toneFor(c.name), fontSize: size * 0.4 }}>{initials(c.name)}</span>;
}

export function VerifiedTick({ label = 'Verified' }: { label?: string }) {
  return (
    <span className="h-verified" title={label}>
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1.5l2.6 1.9 3.2-.1 1 3 2.6 1.9-1 3 1 3-2.6 1.9-1 3-3.2-.1L12 22.5l-2.6-1.9-3.2.1-1-3L2.6 15.8l1-3-1-3 2.6-1.9 1-3 3.2.1z" /><path d="m8 12.2 2.6 2.6L16.2 9" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span className="visually-hidden">{label}</span>
    </span>
  );
}

/** Live numbers with icons. */
export function StatsBand({ items }: { items: { value: number; label: string; icon: IconName }[] }) {
  return (
    <div className="h-stats">
      {items.map((it) => (
        <div className="h-stat" key={it.label}>
          <span className="h-stat-icon"><Icon name={it.icon} size={22} /></span>
          <div>
            <div className="h-stat-value">{it.value.toLocaleString('en-IN')}</div>
            <div className="h-stat-label">{it.label}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Companies on the platform: logo and name cards that slide sideways. */
export function CompanySlider({ companies }: { companies: { id: string; name: string; slug: string; verified: boolean; hasLogo?: boolean; developerCount: number; location?: string | null }[] }) {
  if (companies.length === 0) return null;
  let row = companies;
  while (row.length < 8) row = [...row, ...companies];
  return (
    <div className="h-slider">
      <ul className="h-slider-track">
        {[...row, ...row].map((c, i) => (
          <li key={`${c.id}-${i}`} aria-hidden={i >= row.length ? true : undefined}>
            <Link href={`/companies/${c.slug}`} tabIndex={i >= row.length ? -1 : undefined} className="h-logo-card">
              <CompanyMark c={c} size={46} />
              <span className="h-logo-text">
                <span className="h-logo-name">{c.name}{c.verified && <VerifiedTick />}</span>
                <span className="h-logo-sub">{c.developerCount} on bench{c.location ? ` · ${c.location.split(',')[0]}` : ''}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const ICON_SLUGS = new Set(['angular', 'aws', 'azure', 'data-engineering', 'devops', 'docker', 'flutter', 'go', 'google-cloud', 'java', 'kubernetes', 'machine-learning', 'net', 'nextjs', 'nodejs', 'php', 'python', 'qa-automation', 'react-native', 'react', 'salesforce', 'sap', 'terraform', 'typescript', 'vuejs']);

/** Every technology as an image tile. Tiles open the hire page for that skill when there is one, otherwise a search. */
export function TechGrid({ skills, landing }: { skills: { name: string; slug: string }[]; landing: Set<string> }) {
  return (
    <div className="h-tech-grid">
      {skills.map((s) => (
        <Link key={s.slug} href={landing.has(s.slug) ? `/hire/${s.slug}` : `/search?q=${encodeURIComponent(`Hire ${s.name} developer`)}`} className="h-tech">
          {ICON_SLUGS.has(s.slug)
            ? <img src={`/icons/brand/${s.slug}.svg`} alt="" width={52} height={52} loading="lazy" />
            : <span className="h-tech-mono" aria-hidden="true">{s.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2)}</span>}
          <span className="h-tech-name">{s.name}</span>
          <span className="h-tech-go">Hire <Icon name="arrow" size={13} /></span>
        </Link>
      ))}
    </div>
  );
}

/** Skills on the bench as clean bars, without developer counts. */
export function SkillMeter({ skills }: { skills: { name: string; slug: string; count: number }[] }) {
  if (skills.length === 0) return <p className="muted">Skills appear as companies list developers.</p>;
  const max = Math.max(...skills.map((s) => s.count));
  return (
    <div className="h-meter">
      {skills.map((s, i) => (
        <Link key={s.slug} href={`/search?q=${encodeURIComponent(`Hire ${s.name} developer`)}`} className="h-meter-row">
          <span className="h-meter-rank">{String(i + 1).padStart(2, '0')}</span>
          <span className="h-meter-name">{s.name}</span>
          <span className="h-meter-bar"><span style={{ width: `${Math.max(12, (s.count / max) * 100)}%` }} /></span>
        </Link>
      ))}
    </div>
  );
}

const STEP_ICONS: IconName[] = ['search', 'list', 'chat', 'calendar', 'file', 'briefcase'];

/** Search to start: a connected journey with icons. */
export function Journey({ days }: { days: { day: string; title: string; body: string }[] }) {
  return (
    <ol className="h-journey">
      {days.map((d, i) => (
        <li key={i} className="h-journey-step">
          <span className="h-journey-dot"><Icon name={STEP_ICONS[i % STEP_ICONS.length]} size={20} /></span>
          <span className="h-journey-day">{d.day}</span>
          <h3>{d.title}</h3>
          <p>{d.body}</p>
        </li>
      ))}
    </ol>
  );
}

/** Developer card built for hiring. Visitors are sent to login by the profile page; contact details open only after the company approves. */
export function HireCard({ d }: { d: any }) {
  const a = d.availability;
  const availText = a ? (a.availableNow ? 'Available now' : `Available from ${formatDate(a.availableFrom)}`) : 'Ask for availability';
  const eng = a ? (a.engagement === 'both' ? 'Full or part-time' : a.engagement === 'full-time' ? 'Full-time' : 'Part-time') : null;
  return (
    <article className={`h-dev ${d.featured ? 'is-featured' : ''}`}>
      {d.featured && <span className="h-dev-ribbon">Featured</span>}
      <header className="h-dev-head">
        <span className="h-avatar" style={{ background: toneFor(d.name) }} aria-hidden="true">{initials(d.name)}</span>
        <div className="h-dev-id">
          <h3 className="h-dev-name">{d.name}{d.verified && <VerifiedTick label="Verified developer" />}</h3>
          <div className="h-dev-role">{d.roleTitle ?? `${levelLabel(d.expMonths)} developer`}</div>
        </div>
      </header>
      <dl className="h-dev-facts">
        <div><dt>Experience</dt><dd>{formatExperience(d.expMonths)}</dd></div>
        <div><dt>Rate</dt><dd>{d.rates?.monthlyPaise ? <>{formatINR(d.rates.monthlyPaise)}<small>/mo</small></> : 'On request'}</dd></div>
      </dl>
      <div className={`h-dev-avail ${a?.availableNow ? 'now' : ''}`}><span className="dot" />{availText}{eng ? ` · ${eng}` : ''}</div>
      <div className="h-dev-skills">
        {d.skills.slice(0, 5).map((s: any) => <span key={s.name} className="h-skill">{s.name}{s.years ? <em>{s.years}y</em> : null}</span>)}
        {d.skills.length > 5 && <span className="h-skill more">+{d.skills.length - 5}</span>}
      </div>
      <footer className="h-dev-actions">
        <Link href={`/developers/${d.id}`} className="btn btn-primary btn-sm">View profile</Link>
        <Link href={`/developers/${d.id}`} className="btn btn-outline btn-sm" aria-label={`Shortlist ${d.name}`}><Icon name="list" size={14} /> Shortlist</Link>
      </footer>
      <p className="h-dev-lock"><Icon name="lock" size={13} /> Company contact opens after the company approves your request</p>
    </article>
  );
}

const ROLE_QUERY: Record<string, string> = { frontend: 'Frontend developer', backend: 'Backend developer', 'full-stack': 'Full stack developer', mobile: 'Mobile developer', qa: 'QA automation engineer', devops: 'DevOps engineer', data: 'Data engineer' };
const ROLE_ART: Record<string, { icon: IconName; techs: string[] }> = {
  frontend: { icon: 'bolt', techs: ['react', 'angular', 'vuejs', 'typescript'] },
  backend: { icon: 'briefcase', techs: ['java', 'net', 'nodejs', 'python'] },
  'full-stack': { icon: 'users', techs: ['react', 'nodejs', 'nextjs', 'typescript'] },
  mobile: { icon: 'phone', techs: ['flutter', 'react-native'] },
  qa: { icon: 'shield', techs: ['qa-automation', 'java', 'python'] },
  devops: { icon: 'clock', techs: ['aws', 'docker', 'kubernetes', 'terraform'] },
  data: { icon: 'list', techs: ['data-engineering', 'python', 'machine-learning'] },
};

export function RoleCards({ roles, counts }: { roles: { slug: string; title: string; body: string }[]; counts: Record<string, number> }) {
  return (
    <div className="h-roles">
      {roles.map((r) => {
        const art = ROLE_ART[r.slug] ?? { icon: 'briefcase' as IconName, techs: [] };
        const n = counts[r.slug] ?? 0;
        return (
          <Link key={r.slug} href={`/search?q=${encodeURIComponent(ROLE_QUERY[r.slug] ?? r.title)}`} className="h-role">
            <div className="h-role-top">
              <span className="h-role-icon"><Icon name={art.icon} size={22} /></span>
              <span className={`h-role-count ${n ? '' : 'zero'}`}>{n ? `${n} available` : 'Coming soon'}</span>
            </div>
            <h3>{r.title}</h3>
            <p>{r.body}</p>
            <div className="h-role-foot">
              <span className="h-role-stack">{art.techs.map((t) => <img key={t} src={`/icons/brand/${t}.svg`} alt="" width={28} height={28} loading="lazy" />)}</span>
              <span className="h-role-go"><Icon name="arrow" size={16} /></span>
            </div>
          </Link>
        );
      })}
      <Link href="/search?jd=1" className="h-role h-role-cta">
        <span className="h-role-icon"><Icon name="file" size={22} /></span>
        <h3>Not sure which role?</h3>
        <p>Type your job description and we will rank the developers who fit it.</p>
        <span className="btn btn-copper btn-sm">Type a job description</span>
      </Link>
    </div>
  );
}

/** Ranked company cards. */
export function RankedCompanies({ companies }: { companies: any[] }) {
  return (
    <div className="h-companies">
      {companies.map((c, i) => (
        <Link key={c.id} href={`/companies/${c.slug}`} className="h-company">
          <span className="h-rank">#{i + 1}</span>
          <div className="h-company-head">
            <CompanyMark c={c} size={56} />
            <div style={{ minWidth: 0 }}>
              <h3>{c.name}{c.verified && <VerifiedTick label="Verified company" />}</h3>
              {c.location && <div className="h-company-loc"><Icon name="pin" size={14} /> {c.location}</div>}
            </div>
          </div>
          <div className="h-company-rating">
            <span className="big">{c.ratingAvg > 0 ? c.ratingAvg.toFixed(1) : 'New'}</span>
            <Stars value={c.ratingAvg} />
            <span className="small muted">{c.reviewCount} review{c.reviewCount === 1 ? '' : 's'}</span>
          </div>
          <div className="h-company-stats">
            <div><strong>{c.developerCount}</strong><span>on bench</span></div>
            <div><strong>{c.technologies.length}</strong><span>technologies</span></div>
          </div>
          <div className="h-dev-skills">{c.technologies.slice(0, 4).map((t: string) => <span key={t} className="h-skill">{t}</span>)}</div>
          <span className="h-company-go">View company <Icon name="arrow" size={14} /></span>
        </Link>
      ))}
    </div>
  );
}

/** Companies behind the bench: one spotlight plus the other approved companies. */
export function CompanyShowcase({ c, others, cta }: { c: any; others: any[]; cta: string }) {
  if (!c) return null;
  const facts = [
    { k: 'Developers on bench', v: String(c.developerCount), icon: 'users' as IconName },
    c.location ? { k: 'Location', v: c.location, icon: 'pin' as IconName } : null,
    c.teamSize ? { k: 'Team size', v: c.teamSize, icon: 'building' as IconName } : null,
    c.yearsInBusiness ? { k: 'In business', v: `${c.yearsInBusiness} years`, icon: 'clock' as IconName } : null,
  ].filter(Boolean) as { k: string; v: string; icon: IconName }[];
  return (
    <div className="h-showcase">
      <div className="h-show-main">
        <div className="h-show-side">
          <CompanyMark c={c} size={88} />
          <h3>{c.name}</h3>
          {c.verified && <span className="h-show-badge"><VerifiedTick /> Verified company</span>}
          <Stars value={c.ratingAvg} count={c.reviewCount} />
        </div>
        <div className="h-show-body">
          <p>{c.about}</p>
          <div className="h-show-facts">
            {facts.map((f) => <div key={f.k}><span className="ic"><Icon name={f.icon} size={16} /></span><div><dt>{f.k}</dt><dd>{f.v}</dd></div></div>)}
          </div>
          <div className="h-dev-skills">{(c.technologies ?? []).slice(0, 8).map((t: string) => <span key={t} className="h-skill">{t}</span>)}</div>
          <Link href={`/companies/${c.slug}`} className="btn btn-primary" style={{ marginTop: 18 }}>{cta} <Icon name="arrow" size={16} /></Link>
        </div>
      </div>
      {others.length > 0 && (
        <ul className="h-show-others">
          {others.map((o) => (
            <li key={o.id}>
              <Link href={`/companies/${o.slug}`}>
                <CompanyMark c={o} size={40} />
                <span className="h-other-text"><strong>{o.name}</strong>{o.verified && <VerifiedTick />}<small>{o.developerCount} developers on bench</small></span>
                <Icon name="arrow" size={16} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
