import Link from 'next/link';

export interface Score { score: number; parts: { verified: number; company: number; developer: number }; missing: string[]; companyMissing: string[] }

/** Where each missing step is filled in on the developer form (ids in app/company/developers/form.tsx). */
const FIX_TARGET: Record<string, string> = {
  'Name and role title': '#d-role',
  'Total experience': '#d-years',
  'At least 3 skills with years': '#fix-skills',
  'Education': '#fix-education',
  'Work experience': '#fix-work',
  'At least 1 project with description': '#fix-projects',
  'Resume uploaded': '#fix-resume',
  'Rate (monthly or hourly)': '#d-rate-m',
  'Official email': '#d-email',
  'Skill test or PEID': '#d-test',
};

/** Profile score with the three parts and what is missing. Below 100% the developer ranks lower in search. */
export function ScoreCard({ s }: { s: Score }) {
  const full = s.score >= 100;
  return (
    <section className="card score-card" aria-label="Profile score">
      <div className="score-head">
        <div><div className="label">Profile score</div><div className="score-num">{s.score}%</div></div>
        <div className="score-bar" role="progressbar" aria-valuenow={s.score} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${s.score}%` }} /></div>
      </div>
      <p className="small muted" style={{ margin: '8px 0' }}>{full ? 'Complete. Clients will see this developer first among equal matches.' : 'Complete the profile to reach 100% and clients will see this developer more often in search.'}</p>
      <ul className="score-parts">
        <li><span>Company verified</span><strong>{s.parts.verified} / 10</strong></li>
        <li><span>Company profile</span><strong>{s.parts.company} / 20</strong></li>
        <li><span>Developer details</span><strong>{s.parts.developer} / 70</strong></li>
      </ul>
      {(s.missing.length > 0 || s.companyMissing.length > 0) && (
        <ul className="score-missing" aria-label="Missing steps">
          {s.missing.map((m) => <li key={m}>{FIX_TARGET[m] ? <a href={FIX_TARGET[m]}>{m}</a> : m}</li>)}
          {s.companyMissing.map((m) => <li key={m}><Link href="/company/profile">{m}</Link></li>)}
        </ul>
      )}
    </section>
  );
}
