'use client';

import Link from 'next/link';
import { useState } from 'react';
import { type DevSummary } from '@/components/cards';
import { Icon, SkeletonCards } from '@/components/ui';
import { errorMessage, req, post } from '@/lib/client';
import { formatExperience, formatINR, levelLabel } from '@/lib/format';

interface Parsed { skills: { name: string; slug: string }[]; role: string | null; minYears: number | null; maxYears: number | null }
interface Results { parsed: Parsed; total: number; bestFit: DevSummary[]; top5: DevSummary[]; rest: DevSummary[]; all: DevSummary[] }

interface Filters { budget: string; available: string; engagement: string; level: string; verified: string }

const QUICK = ['React developer', 'Java Spring Boot, 5 years', 'Flutter developer', 'DevOps engineer', 'Senior .NET developer', 'Python Django'];

const shortDate = (v: string | null) => (v ? new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Ask');

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

/**
 * One developer as a card. The avatar ring shows the match score, skills show years as bars,
 * and the company stays hidden. The whole card opens the profile.
 */
export function DevRow({ d, label, showMatch = true }: { d: DevSummary; label?: string; showMatch?: boolean }) {
  const match = showMatch && d.matchPercent !== undefined ? d.matchPercent : null;
  const top = d.skills.slice(0, 3);
  const extra = d.skills.slice(3, 7);
  const maxYears = Math.max(1, ...top.map((s) => s.years || 0));
  const flag = label ?? (d.featured ? 'Featured' : null);
  return (
    <Link href={`/developers/${d.id}`} className={`dev-card fd-card ${label ? 'is-best' : ''}`}>
      <div className="fd-c-head">
        <span className={`fd-ring ${match !== null ? 'has-match' : ''}`} style={match !== null ? { ['--m' as string]: `${match}%` } : undefined} aria-hidden="true">
          <span className="fd-avatar">{initials(d.name)}</span>
        </span>
        <div className="fd-c-id">
          {flag && <span className="fd-flag">{flag}</span>}
          <p className="fd-c-name">{d.name}{d.verified && <span className="fd-verified" title="Verified"><Icon name="shield" size={12} /> Verified</span>}</p>
          <p className="fd-c-role">{d.roleTitle ?? `${levelLabel(d.expMonths)} developer`}</p>
        </div>
        {match !== null && <span className="fd-c-match" aria-label={`${match}% match`}><b>{match}%</b><small>match</small></span>}
      </div>

      {top.length > 0 && (
        <ul className="fd-bars" aria-label="Main skills">
          {top.map((s) => (
            <li key={s.name}>
              <span className="fd-bar-name">{s.name}</span>
              <span className="fd-bar" aria-hidden="true"><i style={{ width: `${Math.max(14, Math.round(((s.years || 0) / maxYears) * 100))}%` }} /></span>
              <span className="fd-bar-yrs">{s.years ? `${s.years} yr` : 'new'}</span>
            </li>
          ))}
        </ul>
      )}
      {extra.length > 0 && (
        <div className="fd-skills">
          {extra.map((s) => <span key={s.name}>{s.name}</span>)}
          {d.skills.length > 7 && <span>+{d.skills.length - 7}</span>}
        </div>
      )}

      <dl className="fd-stats">
        <div><dt><Icon name="briefcase" size={13} /> Experience</dt><dd>{formatExperience(d.expMonths)}</dd></div>
        <div><dt><Icon name="card" size={13} /> Rate</dt><dd>{d.rates?.monthlyPaise ? <>{formatINR(d.rates.monthlyPaise)}<small>/mo</small></> : 'On request'}</dd></div>
        <div><dt><Icon name="clock" size={13} /> Start</dt><dd className={d.availability?.availableNow ? 'avail now' : 'avail'}>{d.availability ? (d.availability.availableNow ? 'Now' : shortDate(d.availability.availableFrom)) : 'Ask'}</dd></div>
      </dl>

      <div className="fd-c-foot">
        <span className="fd-c-lock"><Icon name="lock" size={13} /> Company shown after approval</span>
        <span className="fd-open">View profile <Icon name="arrow" size={14} /></span>
      </div>
    </Link>
  );
}

export function SearchResults({ initialQuery, initial, jdMode, loggedIn, role, initialFilters }: { initialQuery: string; initial: Results | null; jdMode: boolean; loggedIn: boolean; role: string | null; initialFilters?: Partial<Filters> }) {
  const [filters, setFilters] = useState<Filters>({ budget: initialFilters?.budget ?? '', available: initialFilters?.available ?? '', engagement: initialFilters?.engagement ?? '', level: initialFilters?.level ?? '', verified: initialFilters?.verified ?? '' });
  const filterParams = (f: Filters) => ({ ...(f.budget ? { budget: f.budget } : {}), ...(f.available ? { available: f.available } : {}), ...(f.engagement ? { engagement: f.engagement } : {}), ...(f.level ? { level: f.level } : {}), ...(f.verified ? { verified: f.verified } : {}) });
  const [tab, setTab] = useState<'text' | 'jd'>(jdMode ? 'jd' : 'text');
  const [q, setQ] = useState(initialQuery);
  const [jd, setJd] = useState('');
  const [results, setResults] = useState<Results | null>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState(20);
  const [saved, setSaved] = useState(false);
  const [alertToo, setAlertToo] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  async function runText(e?: React.FormEvent, nextLimit = 20, f: Filters = filters, query = q) {
    e?.preventDefault();
    setLoading(true); setError(null); setSaved(false);
    try {
      const fp = filterParams(f);
      const r = await req<Results>(`/api/public/search?${new URLSearchParams({ q: query.trim(), limit: String(nextLimit), ...fp })}`);
      setResults(r);
      setLimit(nextLimit);
      const qs = new URLSearchParams({ ...(query.trim() ? { q: query.trim() } : {}), ...fp }).toString();
      window.history.replaceState(null, '', `/search${qs ? `?${qs}` : ''}`);
    } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }

  async function runJd(text: string, nextLimit = 20) {
    setLoading(true); setError(null); setSaved(false);
    try {
      const form = new FormData();
      form.append('text', text);
      form.append('limit', String(nextLimit));
      const r = await req<Results>('/api/public/search/jd', { method: 'POST', body: form });
      setResults(r);
      setLimit(nextLimit);
    } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }

  function more(n: number) {
    if (tab === 'text') runText(undefined, n);
    else runJd(jd, n);
  }

  function quick(text: string) {
    setTab('text'); setQ(text);
    runText(undefined, limit, filters, text);
  }

  function change(p: Partial<Filters>, run = true) {
    const f = { ...filters, ...p };
    setFilters(f);
    if (run && tab === 'text') runText(undefined, limit, f);
  }

  async function saveSearch() {
    try {
      await post('/api/client/searches', { query: q.trim(), parsed: results?.parsed, alert: alertToo });
      setSaved(true);
    } catch (err) { setError(errorMessage(err)); }
  }

  const p = results?.parsed;
  const searched = !!(p && (p.skills.length > 0 || p.role || p.minYears !== null));
  const anyFilter = !!(filters.budget || filters.available || filters.engagement || filters.level || filters.verified);

  return (
    <>
      <section className="fd-hero">
        <div className="container fd-hero-grid">
          <div>
            <p className="fd-kicker">Find developers</p>
            <h1>Developers on the bench, <span>ready to start</span></h1>
            <p className="fd-lede">Search by skill or role, or type your job description. Every developer gets a match score, and the best fits come first.</p>
            <div className="fd-panel">
              <div className="fd-tabs" role="radiogroup" aria-label="Search type">
                <button type="button" role="radio" aria-checked={tab === 'text'} className={tab === 'text' ? 'on' : ''} onClick={() => setTab('text')}><Icon name="search" size={15} /> Search by skill</button>
                <button type="button" role="radio" aria-checked={tab === 'jd'} className={tab === 'jd' ? 'on' : ''} onClick={() => setTab('jd')}><Icon name="file" size={15} /> Type job description</button>
              </div>
              {tab === 'text' ? (
                <form onSubmit={runText} className="fd-search">
                  <Icon name="search" size={18} />
                  <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder='Try "Hire Angular developer" or "Senior Java, 5 years"' aria-label="Search developers" />
                  <button className="btn btn-copper" type="submit" disabled={loading}>Search</button>
                </form>
              ) : (
                <form onSubmit={(e) => { e.preventDefault(); runJd(jd); }} className="fd-jd">
                  <label htmlFor="jd" className="sr-only">Job description</label>
                  <textarea id="jd" className="textarea" rows={4} value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Role, required skills, years of experience, responsibilities..." />
                  <button type="submit" className="btn btn-copper" disabled={loading || jd.trim().length < 20}>Find matching developers</button>
                </form>
              )}
              <div className="fd-quick" aria-label="Popular searches">
                <span>Try:</span>
                {QUICK.map((t) => <button type="button" key={t} onClick={() => quick(t)}>{t}</button>)}
              </div>
            </div>
          </div>
          <div className="fd-hero-art" aria-hidden="true">
            <img className="fd-photo-a" src="/photos/design-team-640.webp" alt="" width={640} height={427} fetchPriority="high" />
            <img className="fd-photo-b" src="/photos/programmer-screens-640.webp" alt="" width={640} height={360} />
            <div className="fd-badge"><Icon name="lock" size={16} /><div><strong>Privacy first</strong><span>Contact opens after the company approves</span></div></div>
          </div>
        </div>
      </section>

      <div className="container fd-body">
        <aside className={`filter-row fd-filters ${showFilters ? 'open' : ''}`} role="group" aria-label="Filters">
          <div className="fd-filters-head"><strong>Filters</strong>{anyFilter && <button type="button" className="fd-clear" onClick={() => change({ budget: '', available: '', engagement: '', level: '', verified: '' })}>Clear all</button>}</div>
          <fieldset>
            <legend>Experience level</legend>
            {[['', 'Any'], ['junior', 'Junior'], ['mid-level', 'Mid-level'], ['senior', 'Senior']].map(([v, l]) => (
              <label key={l} className="fd-radio"><input type="radio" name="fd-level" checked={filters.level === v} onChange={() => change({ level: v })} /> {l}</label>
            ))}
          </fieldset>
          <label className="fd-field"><span>Budget up to (per month)</span><div className="input-prefix"><span>₹</span><input className="input" type="number" min={0} step={5000} placeholder="Any" value={filters.budget} onChange={(e) => change({ budget: e.target.value }, false)} aria-label="Maximum monthly rate in rupees" /></div></label>
          <label className="fd-field"><span>Can start</span><select className="select" value={filters.available} onChange={(e) => change({ available: e.target.value })}><option value="">Any time</option><option value="0">Now</option><option value="7">Within a week</option><option value="15">Within 15 days</option><option value="30">Within 30 days</option></select></label>
          <label className="fd-field"><span>Engagement</span><select className="select" value={filters.engagement} onChange={(e) => change({ engagement: e.target.value })}><option value="">Full or part-time</option><option value="full-time">Full-time</option><option value="part-time">Part-time</option></select></label>
          <label className="fd-radio fd-verified-only"><input type="checkbox" checked={filters.verified === '1'} onChange={(e) => change({ verified: e.target.checked ? '1' : '' })} /> <Icon name="shield" size={14} /> Verified developers only</label>
          <button type="button" className="btn btn-primary btn-block" onClick={() => { runText(undefined, limit); setShowFilters(false); }} disabled={loading || tab !== 'text'}>Apply</button>
          <div className="fd-aside-card">
            <Icon name="briefcase" size={18} />
            <p><strong>Cannot find the right person?</strong> Post your requirement free and companies with matching developers send proposals.</p>
            <Link href="/post-requirement" className="fd-aside-link">Post a requirement <Icon name="arrow" size={14} /></Link>
          </div>
        </aside>

        <div className="fd-results">
          <div className="fd-results-head">
            <div>
              <h2>{results ? (results.total === 0 ? 'No matches yet' : (q.trim() && tab === 'text') ? `Results for "${q.trim()}"` : 'Developers available now') : 'Search to see developers'}</h2>
              {p && (p.skills.length > 0 || p.role || p.minYears !== null) && (
                <p className="fd-parsed">
                  We looked for {[p.role && `role: ${p.role}`, p.skills.length > 0 && `skills: ${p.skills.map((s) => s.name).join(', ')}`, p.minYears !== null && `experience: ${p.minYears}${p.maxYears ? `–${p.maxYears}` : '+'} years`].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            <div className="fd-head-actions">
              <button type="button" className="btn btn-outline btn-sm fd-filter-toggle" onClick={() => setShowFilters((x) => !x)} aria-expanded={showFilters}><Icon name="list" size={14} /> Filters{anyFilter ? ' (on)' : ''}</button>
              {role === 'client' && tab === 'text' && q.trim() && (
                <span className="fd-save">
                  {!saved && <label className="checkbox small" style={{ margin: 0 }}><input type="checkbox" checked={alertToo} onChange={(e) => setAlertToo(e.target.checked)} /> Email me new matches</label>}
                  <button className="btn btn-sm btn-ghost" onClick={saveSearch} disabled={saved}>{saved ? (alertToo ? 'Saved with alert' : 'Saved') : 'Save this search'}</button>
                </span>
              )}
            </div>
          </div>

          {error && <div className="form-error">{error}</div>}

          {!loggedIn && results && results.total > 0 && (
            <p className="fd-lock"><Icon name="lock" size={14} /><span>Full profiles and chat open after a free <Link href="/signup/client">client sign up</Link>. The company name shows once the company approves your request.</span></p>
          )}

          {loading ? (
            <div className="grid"><SkeletonCards n={4} /></div>
          ) : results ? (
            results.total === 0 ? (
              <div className="fd-empty">
                <span className="fd-empty-icon"><Icon name="search" size={26} /></span>
                <div>
                  <h3>No developers matched yet</h3>
                  <p>Try a broader skill or fewer years of experience. Or post your requirement free, and companies with matching developers will send proposals.</p>
                </div>
                <Link href="/post-requirement" className="btn btn-copper">Post a requirement <Icon name="arrow" size={16} /></Link>
              </div>
            ) : (
              <>
                {results.bestFit.length > 0 && (
                  <section className="fd-group">
                    <h3 className="fd-group-title"><span>{searched ? 'Best fit' : 'Available now'}</span></h3>
                    <div className="fd-list">{results.bestFit.map((d) => <DevRow key={d.id} d={d} label={searched ? 'Best fit' : undefined} showMatch={searched} />)}</div>
                  </section>
                )}
                {results.top5.length > 0 && (
                  <section className="fd-group">
                    <h3 className="fd-group-title"><span>{searched ? 'Next best' : 'More developers'}</span></h3>
                    <div className="fd-list">{results.top5.map((d) => <DevRow key={d.id} d={d} showMatch={searched} />)}</div>
                  </section>
                )}
                {results.rest.length > 0 && (
                  <section className="fd-group">
                    <h3 className="fd-group-title"><span>More matches</span></h3>
                    <div className="fd-list">{results.rest.map((d) => <DevRow key={d.id} d={d} showMatch={searched} />)}</div>
                  </section>
                )}
                <div className="pagination">
                  {[10, 20].map((n) => <button key={n} className={`btn btn-sm ${limit === n ? 'btn-primary' : 'btn-outline'}`} onClick={() => more(n)}>Top {n}</button>)}
                  {results.total > 20 && <button className={`btn btn-sm ${limit === 50 ? 'btn-primary' : 'btn-outline'}`} onClick={() => more(50)}>Show all</button>}
                </div>
              </>
            )
          ) : null}
        </div>
      </div>
    </>
  );
}
