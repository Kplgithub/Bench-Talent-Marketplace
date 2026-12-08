'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { DevCard, type DevSummary } from '@/components/cards';
import { Icon, SkeletonCards } from '@/components/ui';
import { errorMessage, req, post } from '@/lib/client';

interface Parsed { skills: { name: string; slug: string }[]; role: string | null; minYears: number | null; maxYears: number | null }
interface Results { parsed: Parsed; total: number; bestFit: DevSummary[]; top5: DevSummary[]; rest: DevSummary[]; all: DevSummary[] }

interface Filters { budget: string; available: string; engagement: string }

export function SearchResults({ initialQuery, initial, jdMode, loggedIn, role, initialFilters }: { initialQuery: string; initial: Results | null; jdMode: boolean; loggedIn: boolean; role: string | null; initialFilters?: Partial<Filters> }) {
  const [filters, setFilters] = useState<Filters>({ budget: initialFilters?.budget ?? '', available: initialFilters?.available ?? '', engagement: initialFilters?.engagement ?? '' });
  const filterParams = (f: Filters) => ({ ...(f.budget ? { budget: f.budget } : {}), ...(f.available ? { available: f.available } : {}), ...(f.engagement ? { engagement: f.engagement } : {}) });
  const [tab, setTab] = useState<'text' | 'jd'>(jdMode ? 'jd' : 'text');
  const [q, setQ] = useState(initialQuery);
  const [jd, setJd] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [results, setResults] = useState<Results | null>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState(20);
  const [saved, setSaved] = useState(false);
  const [alertToo, setAlertToo] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pendingFile = useRef<File | null>(null);

  // A JD file chosen on the homepage is handed over through sessionStorage.
  useEffect(() => {
    if (!jdMode) return;
    const raw = sessionStorage.getItem('jd-file');
    if (!raw) return;
    sessionStorage.removeItem('jd-file');
    try {
      const { name, type, data } = JSON.parse(raw);
      const bytes = Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0));
      const f = new File([bytes], name, { type });
      pendingFile.current = f;
      setFileName(name);
      runJd(f, '');
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runText(e?: React.FormEvent, nextLimit = 20, f: Filters = filters) {
    e?.preventDefault();
    setLoading(true); setError(null); setSaved(false);
    try {
      const fp = filterParams(f);
      const r = await req<Results>(`/api/public/search?${new URLSearchParams({ q: q.trim(), limit: String(nextLimit), ...fp })}`);
      setResults(r);
      setLimit(nextLimit);
      const qs = new URLSearchParams({ ...(q.trim() ? { q: q.trim() } : {}), ...fp }).toString();
      window.history.replaceState(null, '', `/search${qs ? `?${qs}` : ''}`);
    } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }

  async function runJd(file: File | null, text: string, nextLimit = 20) {
    setLoading(true); setError(null); setSaved(false);
    try {
      const form = new FormData();
      if (file) form.append('file', file);
      else form.append('text', text);
      form.append('limit', String(nextLimit));
      const r = await req<Results>('/api/public/search/jd', { method: 'POST', body: form });
      setResults(r);
      setLimit(nextLimit);
    } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }

  function submitJd(e: React.FormEvent) {
    e.preventDefault();
    if (pendingFile.current) runJd(pendingFile.current, '');
    else runJd(null, jd);
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    pendingFile.current = f;
    setFileName(f?.name ?? null);
    if (f) runJd(f, '');
  }

  function more(n: number) {
    if (tab === 'text') runText(undefined, n);
    else if (pendingFile.current) runJd(pendingFile.current, '', n);
    else runJd(null, jd, n);
  }

  async function saveSearch() {
    try {
      await post('/api/client/searches', { query: q.trim(), parsed: results?.parsed, alert: alertToo });
      setSaved(true);
    } catch (err) { setError(errorMessage(err)); }
  }

  const p = results?.parsed;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Find developers</h1>
          <p>Search by skill or role, or paste your job description. Results show a match score for every developer.</p>
        </div>
      </div>

      <div className="segmented" role="tablist">
        <button role="tab" aria-selected={tab === 'text'} className={tab === 'text' ? 'on' : ''} onClick={() => setTab('text')}>Text search</button>
        <button role="tab" aria-selected={tab === 'jd'} className={tab === 'jd' ? 'on' : ''} onClick={() => setTab('jd')}>Job description</button>
      </div>

      {tab === 'text' ? (
        <form onSubmit={runText} className="search-box" style={{ marginBottom: 20 }}>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder='Try "Hire Angular developer" or "Senior Java, 5 years"' aria-label="Search developers" />
          <div className="actions"><button className="btn btn-copper" type="submit" disabled={loading}><Icon name="search" size={16} /> Search</button></div>
        </form>
      ) : (
        <form onSubmit={submitJd} className="card" style={{ marginBottom: 20 }}>
          <div className="field">
            <label htmlFor="jd">Paste the job description</label>
            <textarea id="jd" className="textarea" value={jd} onChange={(e) => { setJd(e.target.value); pendingFile.current = null; setFileName(null); }} placeholder="Role, required skills, years of experience, responsibilities..." />
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn btn-outline" onClick={() => fileRef.current?.click()}><Icon name="upload" size={16} /> Upload PDF, DOCX or TXT</button>
            <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" hidden onChange={onFile} />
            {fileName && <span className="small muted"><Icon name="file" size={14} /> {fileName}</span>}
            <button type="submit" className="btn btn-copper" disabled={loading || (!jd.trim() && !pendingFile.current)}>Find matching developers</button>
          </div>
        </form>
      )}
      {tab === 'text' && (
        <div className="filter-row" role="group" aria-label="Filters">
          <label><span>Budget up to</span><div className="input-prefix"><span>₹</span><input className="input" type="number" min={0} step={5000} placeholder="per month" value={filters.budget} onChange={(e) => setFilters({ ...filters, budget: e.target.value })} aria-label="Maximum monthly rate in rupees" /></div></label>
          <label><span>Can start</span><select className="select" value={filters.available} onChange={(e) => { const f = { ...filters, available: e.target.value }; setFilters(f); runText(undefined, limit, f); }}><option value="">Any time</option><option value="0">Now</option><option value="7">Within a week</option><option value="15">Within 15 days</option><option value="30">Within 30 days</option></select></label>
          <label><span>Engagement</span><select className="select" value={filters.engagement} onChange={(e) => { const f = { ...filters, engagement: e.target.value }; setFilters(f); runText(undefined, limit, f); }}><option value="">Full or part-time</option><option value="full-time">Full-time</option><option value="part-time">Part-time</option></select></label>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => runText(undefined, limit)} disabled={loading}>Apply</button>
          {(filters.budget || filters.available || filters.engagement) && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { const f = { budget: '', available: '', engagement: '' }; setFilters(f); runText(undefined, limit, f); }}>Clear</button>}
        </div>
      )}

      {error && <div className="form-error">{error}</div>}

      {p && (p.skills.length > 0 || p.role || p.minYears !== null) && (
        <div className="notice info" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', alignItems: 'center' }}>
          <strong>We looked for:</strong>
          {p.role && <span>Role: {p.role}</span>}
          {p.skills.length > 0 && <span>Skills: {p.skills.map((s) => s.name).join(', ')}</span>}
          {p.minYears !== null && <span>Experience: {p.minYears}{p.maxYears ? `–${p.maxYears}` : '+'} years</span>}
          {role === 'client' && tab === 'text' && q.trim() && (
            <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              {!saved && <label className="checkbox small" style={{ margin: 0 }}><input type="checkbox" checked={alertToo} onChange={(e) => setAlertToo(e.target.checked)} /> Email me new matches</label>}
              <button className="btn btn-sm btn-ghost" onClick={saveSearch} disabled={saved}>{saved ? (alertToo ? 'Saved with alert' : 'Saved') : 'Save this search'}</button>
            </span>
          )}
        </div>
      )}

      {!loggedIn && results && results.total > 0 && (
        <p className="small muted" style={{ marginBottom: 16 }}>
          <Icon name="lock" size={13} /> Full profiles, company names and chat open after a free <Link href="/signup/client">client sign up</Link>.
        </p>
      )}

      {loading ? (
        <div className="grid grid-3"><SkeletonCards n={6} /></div>
      ) : results ? (
        results.total === 0 ? (
          <div className="empty">
            <h3>No developers matched yet</h3>
            <p className="muted" style={{ margin: 0 }}>Try a broader skill, fewer years of experience, or browse <Link href="/companies">companies</Link> directly.</p>
          </div>
        ) : (
          <>
            {results.bestFit.length > 0 && (
              <section style={{ marginBottom: 32 }}>
                <h2 style={{ fontSize: '1.4rem' }}>Best fit</h2>
                <div className="grid grid-2" style={{ paddingTop: 10 }}>{results.bestFit.map((d) => <DevCard key={d.id} d={d} label="Best fit" />)}</div>
              </section>
            )}
            {results.top5.length > 0 && (
              <section style={{ marginBottom: 32 }}>
                <h2 style={{ fontSize: '1.4rem' }}>Next best</h2>
                <div className="grid grid-3">{results.top5.map((d) => <DevCard key={d.id} d={d} />)}</div>
              </section>
            )}
            {results.rest.length > 0 && (
              <section>
                <h2 style={{ fontSize: '1.4rem' }}>More matches</h2>
                <div className="grid grid-3">{results.rest.map((d) => <DevCard key={d.id} d={d} />)}</div>
              </section>
            )}
            <div className="pagination">
              {[10, 20].map((n) => <button key={n} className={`btn btn-sm ${limit === n ? 'btn-primary' : 'btn-outline'}`} onClick={() => more(n)}>Top {n}</button>)}
              {results.total > 20 && <button className={`btn btn-sm ${limit === 50 ? 'btn-primary' : 'btn-outline'}`} onClick={() => more(50)}>Show all ({results.total})</button>}
            </div>
          </>
        )
      ) : null}
    </div>
  );
}
