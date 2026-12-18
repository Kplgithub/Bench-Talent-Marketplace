'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon, StatusBadge } from '@/components/ui';
import { errorMessage, post, put, req, upload } from '@/lib/client';
import { formatDate } from '@/lib/format';
import '@/components/interview.css';

type Skill = { name: string; years: number };
type Edu = { degree: string; institute: string; year: string };
type Work = { employer: string; role: string; from: string; to: string };
type Project = { name: string; description: string; technologies: string[] };

type FormState = { name: string; email: string; peid: string; roleTitle: string; expYears: number; expMonthsPart: number; skills: Skill[]; education: Edu[]; workExperience: Work[]; projects: Project[]; availableFrom: string; engagement: 'full-time' | 'part-time' | 'both'; rateMonthly: string; rateHourly: string; skillTestUrl: string; skillTestNote: string; ivOn: boolean; ivDays: number[]; ivFrom: string; ivTo: string; ivSlot: 30 | 45 | 60; ivTz: string };
const IV_DEFAULT = { ivOn: false, ivDays: [1, 2, 3, 4, 5], ivFrom: '11:00', ivTo: '18:00', ivSlot: 30 as const, ivTz: 'Asia/Kolkata' };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Common time zones for interview hours. The saved one is always offered too. */
const ZONES = ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'UTC'];
const empty: FormState = { name: '', email: '', peid: '', roleTitle: '', expYears: 0, expMonthsPart: 0, skills: [{ name: '', years: 1 }], education: [], workExperience: [], projects: [], availableFrom: '', engagement: 'full-time', rateMonthly: '', rateHourly: '', skillTestUrl: '', skillTestNote: '', ...IV_DEFAULT };

export function DeveloperForm({ initial, skillNames, approved }: { initial?: any; skillNames: string[]; approved: boolean }) {
  const router = useRouter();
  const [f, setF] = useState<FormState>(() => initial ? {
    name: initial.name, email: initial.email ?? '', peid: initial.peid ?? '', roleTitle: initial.roleTitle,
    expYears: Math.floor(initial.expMonths / 12), expMonthsPart: initial.expMonths % 12,
    skills: initial.skills.map((s: any) => ({ name: s.name, years: s.years })), education: initial.education, workExperience: initial.workExperience, projects: initial.projects,
    availableFrom: initial.availability?.availableFrom ? String(initial.availability.availableFrom).slice(0, 10) : '', engagement: initial.availability?.engagement ?? 'full-time',
    rateMonthly: initial.rates?.monthlyPaise ? String(initial.rates.monthlyPaise / 100) : '', rateHourly: initial.rates?.hourlyPaise ? String(initial.rates.hourlyPaise / 100) : '', skillTestUrl: initial.skillTest?.url ?? '', skillTestNote: initial.skillTest?.note ?? '',
    ...(initial.interviewHours ? { ivOn: true, ivDays: initial.interviewHours.days, ivFrom: initial.interviewHours.from, ivTo: initial.interviewHours.to, ivSlot: initial.interviewHours.slotMinutes, ivTz: initial.interviewHours.timeZone } : IV_DEFAULT),
  } : empty);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [peidInfo, setPeidInfo] = useState<string | null>(null);
  const set = (patch: Partial<typeof f>) => setF((prev) => ({ ...prev, ...patch }));

  async function fetchPeid() {
    if (!f.peid.trim()) return;
    setBusy('peid'); setPeidInfo(null);
    try {
      const r = await req(`/api/company/peid/${encodeURIComponent(f.peid.trim())}`);
      const p = r.profile;
      set({
        name: f.name || p.name, roleTitle: f.roleTitle || p.roleTitle || '', expYears: p.expMonths ? Math.floor(p.expMonths / 12) : f.expYears, expMonthsPart: p.expMonths ? p.expMonths % 12 : f.expMonthsPart,
        skills: p.skills?.length ? p.skills : f.skills, education: p.education ?? f.education, workExperience: p.workExperience ?? f.workExperience, projects: p.projects ?? f.projects,
      });
      setPeidInfo(`Details for ${p.name} pulled from PEID${r.mode === 'mock' ? ' (test data until PEID access is connected)' : ''}. Review and save.`);
    } catch (err) { setPeidInfo(errorMessage(err)); } finally { setBusy(null); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy('save'); setMsg(null);
    const { rateMonthly, rateHourly, ivOn, ivDays, ivFrom, ivTo, ivSlot, ivTz, ...rest } = f;
    if (ivOn && ivDays.length === 0) { setBusy(null); setMsg({ ok: false, text: 'Pick at least one day for interviews, or turn interview times off.' }); return; }
    const body = { ...rest, email: f.email.trim(), peid: f.peid || null, expYears: Number(f.expYears), expMonthsPart: Number(f.expMonthsPart), skills: f.skills.filter((s) => s.name.trim()).map((s) => ({ name: s.name.trim(), years: Number(s.years) || 0 })),
      availableFrom: f.availableFrom || null, rateMonthlyPaise: rateMonthly ? Math.round(Number(rateMonthly) * 100) : null, rateHourlyPaise: rateHourly ? Math.round(Number(rateHourly) * 100) : null, skillTestUrl: f.skillTestUrl || null, skillTestNote: f.skillTestNote || null,
      interviewHours: ivOn ? { days: [...ivDays].sort(), from: ivFrom, to: ivTo, slotMinutes: Number(ivSlot), timeZone: ivTz } : null };
    try {
      if (initial) { await put(`/api/company/developers/${initial.id}`, body); setMsg({ ok: true, text: 'Saved.' }); router.refresh(); }
      else { const r = await post('/api/company/developers', body); router.push(`/company/developers/${r.developer.id}?created=1`); }
    } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(null); }
  }

  async function onResume(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !initial) return;
    const form = new FormData(); form.append('file', file);
    setBusy('resume'); setMsg(null);
    try { await upload(`/api/company/developers/${initial.id}/resume`, form); setMsg({ ok: true, text: 'Resume uploaded. Only your company can open it.' }); router.refresh(); } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(null); }
  }

  async function createPeid() {
    setBusy('createpeid'); setMsg(null);
    try {
      const r = await post(`/api/company/developers/${initial.id}/create-peid`);
      setMsg({ ok: true, text: r.created ? `PEID ${r.developer.peid} created and an email sent to ${initial.email} asking them to complete it.` : 'This developer already has a PEID.' });
      set({ peid: r.developer.peid });
      router.refresh();
    } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(null); }
  }

  async function action(path: string) {
    setBusy(path); setMsg(null);
    try { await post(`/api/company/developers/${initial.id}/${path}`); router.refresh(); } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(null); }
  }

  const list = <T,>(key: 'education' | 'workExperience' | 'projects', item: T) => set({ [key]: [...(f[key] as T[]), item] } as any);
  const upd = (key: 'education' | 'workExperience' | 'projects', i: number, patch: any) => set({ [key]: (f[key] as any[]).map((x, j) => (j === i ? { ...x, ...patch } : x)) } as any);
  const rm = (key: 'education' | 'workExperience' | 'projects', i: number) => set({ [key]: (f[key] as any[]).filter((_, j) => j !== i) } as any);

  return (
    <form onSubmit={save} className="grid grid-2" style={{ alignItems: 'start' }}>
      <div style={{ display: 'grid', gap: 18 }}>
        <div className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Fetch from PEID</h2>
          <p className="small muted">Enter the developer's Permanent Employee ID to pull their saved education, experience, skills and projects. Leave it empty to add the developer by hand.</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="input" value={f.peid} onChange={(e) => set({ peid: e.target.value })} placeholder="PEID-100245" aria-label="PEID" />
            <button type="button" className="btn btn-outline" onClick={fetchPeid} disabled={busy !== null || !f.peid.trim()}>{busy === 'peid' ? 'Fetching...' : 'Fetch'}</button>
          </div>
          {peidInfo && <div className="notice info" style={{ marginTop: 12, marginBottom: 0 }}>{peidInfo}</div>}
          {initial && !initial.peid && (
            <div style={{ marginTop: 14, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
              <p className="small muted">No PEID yet? Create one for this developer. They will get an email saying they have just been listed and should complete their PEID.</p>
              <button type="button" className="btn btn-sm btn-copper" onClick={createPeid} disabled={busy !== null || !f.email}>Create PEID and email the developer</button>
              {!f.email && <div className="tiny muted" style={{ marginTop: 6 }}>Add the developer's email first.</div>}
            </div>
          )}
        </div>

        <div className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Basics</h2>
          {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
          <div className="field"><label htmlFor="d-name">Full name</label><input id="d-name" className="input" value={f.name} onChange={(e) => set({ name: e.target.value })} required minLength={2} /></div>
          <div className="form-row">
            <div className="field"><label htmlFor="d-email">Official email</label><input id="d-email" type="email" className="input" required autoComplete="off" placeholder="name@yourcompany.com" value={f.email} onChange={(e) => set({ email: e.target.value })} /></div>
          </div>
          <div className="field"><label htmlFor="d-role">Role title</label><input id="d-role" className="input" value={f.roleTitle} onChange={(e) => set({ roleTitle: e.target.value })} placeholder="Angular Developer" required /></div>
          <div className="form-row">
            <div className="field"><label htmlFor="d-years">Total experience (years)</label><input id="d-years" type="number" min={0} max={50} className="input" value={f.expYears} onChange={(e) => set({ expYears: Number(e.target.value) })} required /></div>
            <div className="field"><label htmlFor="d-months">and months</label><input id="d-months" type="number" min={0} max={11} className="input" value={f.expMonthsPart} onChange={(e) => set({ expMonthsPart: Number(e.target.value) })} /></div>
          </div>
        </div>

        <div className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Availability and rate</h2>
          <p className="small muted">Clients filter by these. Profiles with a start date and a rate get more messages.</p>
          <div className="form-row">
            <div className="field"><label htmlFor="d-avail">Available from</label><input id="d-avail" type="date" className="input" value={f.availableFrom} onChange={(e) => set({ availableFrom: e.target.value })} /><span className="hint">Leave empty if available now.</span></div>
            <div className="field"><label htmlFor="d-eng">Engagement</label><select id="d-eng" className="select" value={f.engagement} onChange={(e) => set({ engagement: e.target.value as FormState['engagement'] })}><option value="full-time">Full-time</option><option value="part-time">Part-time</option><option value="both">Full or part-time</option></select></div>
          </div>
          <div className="form-row">
            <div className="field"><label htmlFor="d-rate-m">Monthly rate (₹)</label><input id="d-rate-m" type="number" min={0} step={1000} className="input" value={f.rateMonthly} onChange={(e) => set({ rateMonthly: e.target.value })} placeholder="e.g. 150000" /></div>
            <div className="field"><label htmlFor="d-rate-h">Hourly rate (₹, optional)</label><input id="d-rate-h" type="number" min={0} step={50} className="input" value={f.rateHourly} onChange={(e) => set({ rateHourly: e.target.value })} placeholder="e.g. 900" /></div>
          </div>
          <div className="form-row">
            <div className="field"><label htmlFor="d-test">Skill test link (optional)</label><input id="d-test" type="url" className="input" value={f.skillTestUrl} onChange={(e) => set({ skillTestUrl: e.target.value })} placeholder="https://..." pattern="https://.*" /><span className="hint">A HackerRank, Codility or similar result page. Shown to signed-in clients.</span></div>
            <div className="field"><label htmlFor="d-test-note">Skill test note</label><input id="d-test-note" className="input" value={f.skillTestNote} onChange={(e) => set({ skillTestNote: e.target.value })} maxLength={300} placeholder="e.g. Angular, 92nd percentile, Oct 2026" /></div>
          </div>
          {initial?.verified && <p className="small" style={{ margin: 0 }}><Icon name="shield" size={14} /> This developer is marked verified by the platform.</p>}
        </div>

        <div className="card iv-hours">
          <h2 style={{ fontSize: '1.2rem' }}>Interview times</h2>
          <p className="small muted">Set when this developer can take interview calls. Clients who have unlocked the chat book a free slot from these times, and a booked slot cannot be taken twice.</p>
          <label className="iv-switch"><input type="checkbox" checked={f.ivOn} onChange={(e) => set({ ivOn: e.target.checked })} /> <span>Let clients book interview slots</span></label>
          {f.ivOn && (
            <>
              <fieldset className="iv-days">
                <legend className="small">Days</legend>
                {DAYS.map((d, i) => (
                  <label key={d} className={f.ivDays.includes(i) ? 'on' : ''}>
                    <input type="checkbox" checked={f.ivDays.includes(i)} onChange={(e) => set({ ivDays: e.target.checked ? [...f.ivDays, i] : f.ivDays.filter((x) => x !== i) })} />{d}
                  </label>
                ))}
              </fieldset>
              <div className="form-row">
                <div className="field"><label htmlFor="iv-from">From</label><input id="iv-from" type="time" className="input" value={f.ivFrom} onChange={(e) => set({ ivFrom: e.target.value })} required /></div>
                <div className="field"><label htmlFor="iv-to">To</label><input id="iv-to" type="time" className="input" value={f.ivTo} onChange={(e) => set({ ivTo: e.target.value })} required /></div>
              </div>
              <div className="form-row">
                <div className="field"><label htmlFor="iv-slot">Each interview</label><select id="iv-slot" className="select" value={f.ivSlot} onChange={(e) => set({ ivSlot: Number(e.target.value) as 30 | 45 | 60 })}><option value={30}>30 minutes</option><option value={45}>45 minutes</option><option value={60}>1 hour</option></select></div>
                <div className="field"><label htmlFor="iv-tz">Time zone</label><select id="iv-tz" className="select" value={f.ivTz} onChange={(e) => set({ ivTz: e.target.value })}>{[...new Set([f.ivTz, ...ZONES])].map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</select></div>
              </div>
              <span className="hint">Clients see the slots in their own time zone. Slots open up to 14 days ahead, at least 2 hours from now.</span>
            </>
          )}
        </div>

        <div className="card" id="fix-skills">
          <h2 style={{ fontSize: '1.2rem' }}>Skills</h2>
          <p className="small muted">Pick from the skill list where possible, with years per skill. Skills in the list are what clients search by.</p>
          {f.skills.map((s, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <input className="input" list="skill-names" value={s.name} onChange={(e) => set({ skills: f.skills.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} placeholder="Skill" aria-label="Skill" />
              <input className="input" type="number" min={0} max={50} step={0.5} value={s.years} onChange={(e) => set({ skills: f.skills.map((x, j) => (j === i ? { ...x, years: Number(e.target.value) } : x)) })} aria-label="Years" style={{ width: 90 }} />
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Remove skill" onClick={() => set({ skills: f.skills.filter((_, j) => j !== i) })}>×</button>
            </div>
          ))}
          <datalist id="skill-names">{skillNames.map((n) => <option key={n} value={n} />)}</datalist>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => set({ skills: [...f.skills, { name: '', years: 1 }] })}>Add skill</button>
        </div>
      </div>

      <div style={{ display: 'grid', gap: 18 }}>
        {initial && (
          <div className="card" id="fix-resume">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div><strong>{initial.platformId}</strong> <StatusBadge status={initial.status} />{initial.listing && <div className="tiny muted">Listed until {formatDate(initial.listing.endsAt)}</div>}</div>
              <div className="actions">
                {(initial.status === 'draft' || initial.status === 'hidden') && <button type="button" className="btn btn-sm btn-primary" disabled={busy !== null || !approved} onClick={() => action('list')}>List developer</button>}
                {initial.status === 'listed' && <button type="button" className="btn btn-sm btn-outline" disabled={busy !== null} onClick={() => action('hide')}>Hide</button>}
                {(initial.status === 'listed' || initial.status === 'hidden') && <button type="button" className="btn btn-sm btn-outline" disabled={busy !== null} onClick={() => action('hired')}>Mark as hired</button>}
                {initial.status === 'listed' && <Link href={`/developers/${initial.id}`} className="btn btn-sm btn-ghost" target="_blank">View as client</Link>}
              </div>
            </div>
            {!approved && <p className="tiny muted" style={{ margin: '8px 0 0' }}>Listing opens once your company is approved.</p>}
            <div style={{ marginTop: 14, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
              <label className="label" htmlFor="resume">Resume (PDF or DOCX, visible to your company only)</label>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
                <input id="resume" type="file" accept=".pdf,.docx" onChange={onResume} disabled={busy !== null} />
                {initial.hasResume && <a href={`/api/company/developers/${initial.id}/resume`} target="_blank" rel="noopener" className="btn btn-sm btn-outline"><Icon name="file" size={14} /> Open current resume</a>}
              </div>
            </div>
          </div>
        )}

        <div className="card" id="fix-education">
          <h2 style={{ fontSize: '1.2rem' }}>Education</h2>
          {f.education.map((e, i) => (
            <div key={i} className="form-row three" style={{ alignItems: 'end', marginBottom: 4 }}>
              <div className="field"><label>Degree</label><input className="input" value={e.degree} onChange={(ev) => upd('education', i, { degree: ev.target.value })} required /></div>
              <div className="field"><label>Institute</label><input className="input" value={e.institute} onChange={(ev) => upd('education', i, { institute: ev.target.value })} /></div>
              <div className="field"><label>Year</label><div style={{ display: 'flex', gap: 6 }}><input className="input" value={e.year} onChange={(ev) => upd('education', i, { year: ev.target.value })} /><button type="button" className="btn btn-ghost btn-sm" aria-label="Remove" onClick={() => rm('education', i)}>×</button></div></div>
            </div>
          ))}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => list('education', { degree: '', institute: '', year: '' })}>Add education</button>
        </div>

        <div className="card" id="fix-work">
          <h2 style={{ fontSize: '1.2rem' }}>Work experience</h2>
          {f.workExperience.map((w, i) => (
            <div key={i} style={{ borderBottom: '1px solid var(--line)', marginBottom: 10, paddingBottom: 6 }}>
              <div className="form-row">
                <div className="field"><label>Employer</label><input className="input" value={w.employer} onChange={(ev) => upd('workExperience', i, { employer: ev.target.value })} required /></div>
                <div className="field"><label>Role</label><input className="input" value={w.role} onChange={(ev) => upd('workExperience', i, { role: ev.target.value })} /></div>
                <div className="field"><label>From</label><input className="input" value={w.from} onChange={(ev) => upd('workExperience', i, { from: ev.target.value })} placeholder="2021-07" /></div>
                <div className="field"><label>To</label><div style={{ display: 'flex', gap: 6 }}><input className="input" value={w.to} onChange={(ev) => upd('workExperience', i, { to: ev.target.value })} placeholder="Present" /><button type="button" className="btn btn-ghost btn-sm" aria-label="Remove" onClick={() => rm('workExperience', i)}>×</button></div></div>
              </div>
            </div>
          ))}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => list('workExperience', { employer: '', role: '', from: '', to: '' })}>Add work experience</button>
        </div>

        <div className="card" id="fix-projects">
          <h2 style={{ fontSize: '1.2rem' }}>Projects</h2>
          {f.projects.map((p, i) => (
            <div key={i} style={{ borderBottom: '1px solid var(--line)', marginBottom: 10, paddingBottom: 6 }}>
              <div className="field"><label>Project name</label><div style={{ display: 'flex', gap: 6 }}><input className="input" value={p.name} onChange={(ev) => upd('projects', i, { name: ev.target.value })} required /><button type="button" className="btn btn-ghost btn-sm" aria-label="Remove" onClick={() => rm('projects', i)}>×</button></div></div>
              <div className="field"><label>Description</label><textarea className="textarea" style={{ minHeight: 70 }} value={p.description} onChange={(ev) => upd('projects', i, { description: ev.target.value })} /></div>
              <div className="field"><label>Technologies (comma separated)</label><input className="input" value={p.technologies.join(', ')} onChange={(ev) => upd('projects', i, { technologies: ev.target.value.split(',').map((t) => t.trim()).filter(Boolean) })} /></div>
            </div>
          ))}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => list('projects', { name: '', description: '', technologies: [] })}>Add project</button>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button className="btn btn-primary btn-lg" disabled={busy !== null}>{busy === 'save' ? 'Saving...' : initial ? 'Save changes' : 'Save developer'}</button>
          <Link href="/company/developers" className="btn btn-ghost">Back to list</Link>
        </div>
        {!initial && <p className="small muted">After saving you can upload the resume and list the developer.</p>}
      </div>
    </form>
  );
}
