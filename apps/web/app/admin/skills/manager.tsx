'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { del, errorMessage, post, put } from '@/lib/client';
import { TagInput } from '@/components/tag-input';

interface Skill { id: number; name: string; slug: string; synonyms: string[]; isPopular: boolean; hasLanding: boolean; sortOrder: number; landing: any; developerCount: number }

const BLANK: Omit<Skill, 'id' | 'developerCount' | 'slug'> = { name: '', synonyms: [], isPopular: false, hasLanding: false, sortOrder: 100, landing: null };

export function SkillsManager({ skills }: { skills: Skill[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Partial<Skill> | null>(null);
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const shown = skills.filter((s) => !filter || s.name.toLowerCase().includes(filter.toLowerCase()) || s.synonyms.some((x) => x.toLowerCase().includes(filter.toLowerCase())));

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!editing) return;
    setBusy(true); setErr(null);
    const body = { name: editing.name, synonyms: editing.synonyms ?? [], isPopular: !!editing.isPopular, hasLanding: !!editing.hasLanding, sortOrder: Number(editing.sortOrder ?? 100), landing: editing.hasLanding ? editing.landing ?? null : null };
    try { if (editing.id) await put(`/api/admin/skills/${editing.id}`, body); else await post('/api/admin/skills', body); setEditing(null); router.refresh(); } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
  }
  async function remove(id: number) {
    setBusy(true); setErr(null);
    try { await del(`/api/admin/skills/${id}`); setEditing(null); router.refresh(); } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
  }
  const landing = editing?.landing ?? { heading: '', intro: '', sections: [], faq: [] };
  const setLanding = (patch: any) => setEditing({ ...editing, landing: { ...landing, ...patch } });

  return (
    <>
      <div className="list-search">
        <input className="input" placeholder="Filter skills" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <button className="btn btn-primary" onClick={() => setEditing({ ...BLANK })}>Add skill</button>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Skill</th><th>Synonyms</th><th>Developers</th><th>Popular</th><th>Landing page</th><th>Order</th><th></th></tr></thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.id}>
                <td><strong>{s.name}</strong><br /><span className="small muted">/hire/{s.slug}</span></td>
                <td className="small">{s.synonyms.join(', ') || <span className="muted">none</span>}</td>
                <td>{s.developerCount}</td><td>{s.isPopular ? 'Yes' : ''}</td><td>{s.hasLanding ? 'Yes' : ''}</td><td>{s.sortOrder}</td>
                <td><button className="btn btn-ghost btn-sm" onClick={() => setEditing(s)}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <form className="modal" style={{ maxWidth: 720 }} onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <h2 style={{ fontSize: '1.2rem', marginTop: 0 }}>{editing.id ? `Edit ${editing.name}` : 'New skill'}</h2>
            {err && <div className="form-error">{err}</div>}
            <div className="field"><label htmlFor="sk-name">Name</label><input id="sk-name" className="input" value={editing.name ?? ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required /></div>
            <div className="field"><label>Synonyms (press Enter after each)</label><TagInput value={editing.synonyms ?? []} onChange={(v) => setEditing({ ...editing, synonyms: v })} placeholder="e.g. ReactJS" /></div>
            <div className="grid-2">
              <label className="check"><input type="checkbox" checked={!!editing.isPopular} onChange={(e) => setEditing({ ...editing, isPopular: e.target.checked })} /> Show in "Popular technologies"</label>
              <label className="check"><input type="checkbox" checked={!!editing.hasLanding} onChange={(e) => setEditing({ ...editing, hasLanding: e.target.checked })} /> Has its own landing page</label>
            </div>
            <div className="field"><label htmlFor="sk-order">Sort order (lower first)</label><input id="sk-order" type="number" className="input" value={editing.sortOrder ?? 100} onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) })} /></div>
            {editing.hasLanding && (
              <fieldset className="fieldset">
                <legend>Landing page copy (leave empty to use the generated copy)</legend>
                <div className="field"><label htmlFor="l-h">Heading</label><input id="l-h" className="input" value={landing.heading ?? ''} onChange={(e) => setLanding({ heading: e.target.value })} /></div>
                <div className="field"><label htmlFor="l-i">Intro</label><textarea id="l-i" className="input" rows={3} value={landing.intro ?? ''} onChange={(e) => setLanding({ intro: e.target.value })} /></div>
                <div className="field"><label>Sections</label>
                  {(landing.sections ?? []).map((s: any, i: number) => (
                    <div key={i} className="json-row"><div style={{ flex: 1 }}>
                      <input className="input" placeholder="Section title" value={s.title ?? ''} onChange={(e) => setLanding({ sections: landing.sections.map((x: any, j: number) => (j === i ? { ...x, title: e.target.value } : x)) })} style={{ marginBottom: 6 }} />
                      <textarea className="input" rows={4} placeholder="Section text" value={s.body ?? ''} onChange={(e) => setLanding({ sections: landing.sections.map((x: any, j: number) => (j === i ? { ...x, body: e.target.value } : x)) })} />
                    </div><button type="button" className="btn btn-ghost btn-sm" onClick={() => setLanding({ sections: landing.sections.filter((_: any, j: number) => j !== i) })}>Remove</button></div>
                  ))}
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setLanding({ sections: [...(landing.sections ?? []), { title: '', body: '' }] })}>Add section</button>
                </div>
                <div className="field"><label>FAQ</label>
                  {(landing.faq ?? []).map((f: any, i: number) => (
                    <div key={i} className="json-row"><div style={{ flex: 1 }}>
                      <input className="input" placeholder="Question" value={f.q ?? ''} onChange={(e) => setLanding({ faq: landing.faq.map((x: any, j: number) => (j === i ? { ...x, q: e.target.value } : x)) })} style={{ marginBottom: 6 }} />
                      <textarea className="input" rows={2} placeholder="Answer" value={f.a ?? ''} onChange={(e) => setLanding({ faq: landing.faq.map((x: any, j: number) => (j === i ? { ...x, a: e.target.value } : x)) })} />
                    </div><button type="button" className="btn btn-ghost btn-sm" onClick={() => setLanding({ faq: landing.faq.filter((_: any, j: number) => j !== i) })}>Remove</button></div>
                  ))}
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setLanding({ faq: [...(landing.faq ?? []), { q: '', a: '' }] })}>Add question</button>
                </div>
              </fieldset>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-primary" disabled={busy}>Save</button>
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              {editing.id && <button type="button" className="btn btn-ghost" style={{ marginLeft: 'auto', color: 'var(--red)' }} disabled={busy} onClick={() => remove(editing.id!)}>Delete skill</button>}
            </div>
          </form>
        </div>
      )}
    </>
  );
}
