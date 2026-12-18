'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { TagInput } from '@/components/tag-input';
import { Icon } from '@/components/ui';
import type { DevSummary } from '@/components/cards';
import { errorMessage, post } from '@/lib/client';
import { DevRow } from '../search/results';

interface Done { token: string | null; total: number; developers: DevSummary[]; title: string; email: string }

const YEARS = [0, 1, 2, 3, 5, 8, 10];

/**
 * One-minute requirement form for visitors. On submit the matching developers appear right
 * below the form (company and contact details stay hidden, same as search), and the person
 * gets an email with a private link and alerts for new matches.
 */
export function LeadForm({ skillNames, initial }: { skillNames: string[]; initial: { skills: string[]; minYears: number; engagement: string } }) {
  const [f, setF] = useState({ skills: initial.skills, minYears: initial.minYears, budget: '', engagement: initial.engagement, city: '', name: '', email: '', companyName: '', notes: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.skills.length) { setError('Add at least one skill.'); return; }
    setBusy(true); setError(null);
    try {
      const r = await post<{ token: string | null; total: number; developers: DevSummary[]; lead?: { title: string } }>('/api/public/requirement-leads', {
        name: f.name, email: f.email, companyName: f.companyName, skills: f.skills, minYears: Number(f.minYears),
        budget: f.budget ? Number(f.budget) : null, budgetUnit: 'month', engagement: f.engagement, city: f.city || null, notes: f.notes || null, website: f.website,
      });
      setDone({ token: r.token, total: r.total, developers: r.developers, title: r.lead?.title ?? f.skills.join(', '), email: f.email });
      setBusy(false);
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }

  if (done) {
    return (
      <div className="prq-done" ref={resultsRef} id="matches">
        <div className="prq-done-head">
          <span className="prq-tick" aria-hidden="true"><Icon name="check" size={20} /></span>
          <div>
            <h2>{done.total ? `${done.total} developer${done.total === 1 ? '' : 's'} match your requirement` : 'Requirement received'}</h2>
            <p>{done.title}. We sent a private link to <b>{done.email}</b> and will email you when a new matching developer is listed.</p>
          </div>
        </div>
        {done.developers.length > 0 ? (
          <div className="fd-page"><div className="fd-list">{done.developers.map((d, i) => <DevRow key={d.id} d={d} label={i < 2 ? 'Best fit' : undefined} />)}</div></div>
        ) : (
          <div className="prq-none">
            <strong>No listed developer matches yet.</strong>
            <p>Our team has your requirement and companies add developers every day. You will get an email as soon as someone matches.</p>
          </div>
        )}
        <div className="prq-next">
          <div>
            <strong>Want to shortlist and chat?</strong>
            <p>Create a free client account with the same email. Company details open once a company accepts your shortlist.</p>
          </div>
          <div className="prq-next-actions">
            <Link href="/signup/client" className="btn btn-primary">Create free account <Icon name="arrow" size={16} /></Link>
            {done.token && <Link href={`/post-requirement/matches/${done.token}`} className="btn btn-outline">Open my matches page</Link>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <form className="prq-form" onSubmit={submit} noValidate={false}>
      {error && <div className="form-error" role="alert">{error}</div>}
      <fieldset>
        <legend><span>1</span> Which developer do you need?</legend>
        <div className="field"><label>Skills</label><TagInput value={f.skills} onChange={(skills) => set({ skills })} suggestions={skillNames} placeholder="e.g. React, Node.js (press Enter)" /></div>
        <div className="form-row">
          <div className="field"><label htmlFor="prq-years">Experience</label>
            <select id="prq-years" className="select" value={f.minYears} onChange={(e) => set({ minYears: Number(e.target.value) })}>
              {YEARS.map((y) => <option key={y} value={y}>{y === 0 ? 'Any experience' : `${y}+ years`}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="prq-eng">Engagement</label>
            <select id="prq-eng" className="select" value={f.engagement} onChange={(e) => set({ engagement: e.target.value })}>
              <option value="full-time">Full-time</option><option value="part-time">Part-time</option><option value="both">Either</option>
            </select>
          </div>
        </div>
        <div className="form-row">
          <div className="field"><label htmlFor="prq-budget">Budget per month in ₹ (optional)</label><input id="prq-budget" type="number" inputMode="numeric" className="input" min={0} step={5000} value={f.budget} onChange={(e) => set({ budget: e.target.value })} placeholder="e.g. 120000" /></div>
          <div className="field"><label htmlFor="prq-city">City (optional)</label><input id="prq-city" className="input" maxLength={80} value={f.city} onChange={(e) => set({ city: e.target.value })} placeholder="e.g. Pune, or Remote" /></div>
        </div>
      </fieldset>
      <fieldset>
        <legend><span>2</span> Where should we send the matches?</legend>
        <div className="form-row">
          <div className="field"><label htmlFor="prq-name">Your name</label><input id="prq-name" name="name" className="input" required minLength={2} maxLength={100} autoComplete="name" value={f.name} onChange={(e) => set({ name: e.target.value })} /></div>
          <div className="field"><label htmlFor="prq-company">Company name</label><input id="prq-company" name="company" className="input" required minLength={2} maxLength={150} autoComplete="organization" value={f.companyName} onChange={(e) => set({ companyName: e.target.value })} /></div>
        </div>
        <div className="field"><label htmlFor="prq-email">Work email</label><input id="prq-email" name="email" type="email" className="input" required maxLength={200} autoComplete="email" value={f.email} onChange={(e) => set({ email: e.target.value })} placeholder="name@yourcompany.com" /><span className="hint">Company email only. We never show it to anyone.</span></div>
        <div className="field"><label htmlFor="prq-notes">Anything else? (optional)</label><textarea id="prq-notes" className="textarea" rows={2} maxLength={1000} value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Project, start date, remote or on-site" /></div>
        <div className="prq-hp" aria-hidden="true"><label htmlFor="prq-website">Website</label><input id="prq-website" tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set({ website: e.target.value })} /></div>
      </fieldset>
      <button className="btn btn-primary btn-lg prq-submit" disabled={busy}>{busy ? 'Finding developers…' : 'Show matching developers'} {!busy && <Icon name="arrow" size={16} />}</button>
      <p className="prq-fine"><Icon name="lock" size={13} /> No account needed. Free. You can turn off emails any time.</p>
    </form>
  );
}
