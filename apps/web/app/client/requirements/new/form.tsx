'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { TagInput } from '@/components/tag-input';
import { errorMessage, post } from '@/lib/client';

export function RequirementForm({ skillNames, initial }: { skillNames: string[]; initial?: { skills: string[]; minYears: number; engagement: string; title: string } }) {
  const router = useRouter();
  const [f, setF] = useState({ title: initial?.title ?? '', description: '', skills: initial?.skills ?? ([] as string[]), minYears: initial?.minYears ?? 2, budget: '', budgetUnit: 'month', engagement: initial?.engagement ?? 'full-time', startDate: '', durationMonths: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const r = await post<{ id: string }>('/api/client/requirements', {
        title: f.title, description: f.description, skills: f.skills, minYears: Number(f.minYears), budgetPaise: f.budget ? Math.round(Number(f.budget) * 100) : null, budgetUnit: f.budgetUnit,
        engagement: f.engagement, startDate: f.startDate || null, durationMonths: f.durationMonths ? Number(f.durationMonths) : null,
      });
      router.push(`/client/requirements/${r.id}?posted=1`);
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  return (
    <form className="card" onSubmit={submit} style={{ maxWidth: 760 }}>
      {error && <div className="form-error">{error}</div>}
      <div className="field"><label htmlFor="rq-title">Title</label><input id="rq-title" className="input" value={f.title} onChange={(e) => set({ title: e.target.value })} required minLength={5} maxLength={150} placeholder="e.g. Angular developer for a 6-month insurance portal" /></div>
      <div className="field"><label htmlFor="rq-desc">Description</label><textarea id="rq-desc" className="textarea" rows={5} value={f.description} onChange={(e) => set({ description: e.target.value })} required minLength={30} maxLength={5000} placeholder="What will the developer build, who will they work with, remote or on-site, working hours." /><span className="hint">Phone numbers, emails and links are removed automatically.</span></div>
      <div className="field"><label>Skills needed</label><TagInput value={f.skills} onChange={(skills) => set({ skills })} suggestions={skillNames} placeholder="Type a skill and press Enter" /></div>
      <div className="form-row">
        <div className="field"><label htmlFor="rq-years">Minimum experience (years)</label><input id="rq-years" type="number" className="input" min={0} max={30} value={f.minYears} onChange={(e) => set({ minYears: Number(e.target.value) })} /></div>
        <div className="field"><label htmlFor="rq-eng">Engagement</label><select id="rq-eng" className="select" value={f.engagement} onChange={(e) => set({ engagement: e.target.value })}><option value="full-time">Full-time</option><option value="part-time">Part-time</option><option value="both">Either</option></select></div>
      </div>
      <div className="form-row">
        <div className="field"><label htmlFor="rq-budget">Budget (₹, optional)</label><input id="rq-budget" type="number" className="input" min={0} step={1000} value={f.budget} onChange={(e) => set({ budget: e.target.value })} placeholder="150000" /></div>
        <div className="field"><label htmlFor="rq-unit">Per</label><select id="rq-unit" className="select" value={f.budgetUnit} onChange={(e) => set({ budgetUnit: e.target.value })}><option value="month">Month</option><option value="hour">Hour</option></select></div>
      </div>
      <div className="form-row">
        <div className="field"><label htmlFor="rq-start">Start date (optional)</label><input id="rq-start" type="date" className="input" value={f.startDate} onChange={(e) => set({ startDate: e.target.value })} /></div>
        <div className="field"><label htmlFor="rq-months">Duration in months (optional)</label><input id="rq-months" type="number" className="input" min={1} max={60} value={f.durationMonths} onChange={(e) => set({ durationMonths: e.target.value })} /></div>
      </div>
      <button className="btn btn-primary" disabled={busy || f.skills.length === 0}>{busy ? 'Posting…' : 'Post requirement'}</button>
    </form>
  );
}
