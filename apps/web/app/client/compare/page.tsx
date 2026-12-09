import Link from 'next/link';
import { api, ApiError } from '@/lib/api';
import { formatDate, formatExperience, formatINR } from '@/lib/format';
import { Icon, Stars } from '@/components/ui';
import { availabilityText } from '@/components/cards';

export default async function ComparePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const ids = (sp.ids ?? '').split(',').filter(Boolean).slice(0, 4);
  let devs: any[] = [];
  let error: string | null = null;
  if (ids.length >= 2) {
    try { devs = (await api<any>(`/api/client/compare?ids=${ids.join(',')}`)).developers; } catch (e) { error = e instanceof ApiError ? e.message : 'Could not load the comparison.'; }
  }
  if (ids.length < 2 || error) {
    return (
      <>
        <div className="page-head"><div><h1>Compare developers</h1><p>Pick two to four developers from your shortlist to see them side by side.</p></div></div>
        <div className="empty"><h3>{error ?? 'Pick at least two developers'}</h3><p className="muted" style={{ margin: 0 }}>Go to your <Link href="/client/shortlist">shortlist</Link>, tick the developers and press Compare.</p></div>
      </>
    );
  }
  const allSkills = Array.from(new Set(devs.flatMap((d) => d.skills.map((s: any) => s.name)))).slice(0, 14);
  const maxExp = Math.max(...devs.map((d) => d.expMonths));
  const minRate = Math.min(...devs.map((d) => d.rates?.monthlyPaise ?? Infinity));
  const yearsOf = (d: any, skill: string) => d.skills.find((s: any) => s.name === skill)?.years ?? null;
  return (
    <>
      <div className="page-head"><div><h1>Compare developers</h1><p>Side by side. The best value in each row is highlighted.</p></div><Link href="/client/shortlist" className="btn btn-ghost">Back to shortlist</Link></div>
      <div className="compare-wrap">
        <table className="compare">
          <thead><tr><th scope="col" style={{ width: '20%' }}></th>{devs.map((d) => <th key={d.id} scope="col"><Link href={`/developers/${d.id}`}>{d.name}</Link>{d.verified && <span className="verified-mark"><Icon name="shield" size={12} /> Verified</span>}<div className="small muted" style={{ fontFamily: 'var(--font-sans)', fontWeight: 400 }}>{d.roleTitle}</div></th>)}</tr></thead>
          <tbody>
            <tr><th scope="row">Experience</th>{devs.map((d) => <td key={d.id} className={d.expMonths === maxExp ? 'hi' : ''}>{formatExperience(d.expMonths)}</td>)}</tr>
            <tr><th scope="row">Monthly rate</th>{devs.map((d) => <td key={d.id} className={d.rates?.monthlyPaise && d.rates.monthlyPaise === minRate ? 'hi' : ''}>{d.rates?.monthlyPaise ? formatINR(d.rates.monthlyPaise) : <span className="muted">Ask in chat</span>}</td>)}</tr>
            <tr><th scope="row">Availability</th>{devs.map((d) => <td key={d.id} className={d.availability?.availableNow ? 'hi' : ''}>{availabilityText(d.availability)}</td>)}</tr>
            <tr><th scope="row">Company</th>{devs.map((d) => <td key={d.id}>{d.company.name ? <Link href={`/companies/${d.company.slug}`}>{d.company.name}</Link> : <span className="muted">Shown after approval</span>}{d.company.verified && <span className="badge badge-ink" style={{ marginLeft: 6 }}>Verified</span>}<div><Stars value={d.company.ratingAvg ?? 0} count={d.company.reviewCount ?? 0} /></div></td>)}</tr>
            <tr><th scope="row">Skill test</th>{devs.map((d) => <td key={d.id}>{d.skillTest ? <a href={d.skillTest.url} target="_blank" rel="noopener noreferrer">View result</a> : <span className="muted">—</span>}</td>)}</tr>
            {allSkills.map((skill) => {
              const best = Math.max(...devs.map((d) => yearsOf(d, skill) ?? -1));
              return <tr key={skill}><th scope="row">{skill}</th>{devs.map((d) => { const y = yearsOf(d, skill); return <td key={d.id} className={y !== null && y === best && best > 0 ? 'hi' : ''}>{y !== null ? `${y} yr` : <span className="muted">—</span>}</td>; })}</tr>;
            })}
            <tr><th scope="row">Projects</th>{devs.map((d) => <td key={d.id} className="small">{d.projects?.slice(0, 3).map((p: any) => <div key={p.name} style={{ marginBottom: 6 }}><strong>{p.name}</strong><div className="muted">{p.description?.slice(0, 120)}{p.description?.length > 120 ? '…' : ''}</div></div>) ?? '—'}</td>)}</tr>
            <tr><th scope="row">Education</th>{devs.map((d) => <td key={d.id} className="small">{d.education?.map((e: any) => <div key={e.degree + e.year}>{e.degree}{e.year ? ` (${e.year})` : ''}</div>) ?? '—'}</td>)}</tr>
            <tr><th scope="row">Listed</th>{devs.map((d) => <td key={d.id}>{d.available ? 'Yes' : <span className="muted">No longer listed</span>}{d.shortlisted ? <div className="tiny muted">On your shortlist</div> : null}</td>)}</tr>
            <tr><th scope="row"></th>{devs.map((d) => <td key={d.id}><Link href={`/developers/${d.id}`} className="btn btn-sm btn-primary">Open profile</Link></td>)}</tr>
          </tbody>
        </table>
      </div>
      <p className="tiny muted" style={{ marginTop: 12 }}>Compared on {formatDate(new Date())}. Rates and availability are set by each company.</p>
    </>
  );
}
