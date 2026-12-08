'use client';

import { useState } from 'react';

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

const label = (k: string) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());

/**
 * Edits any JSON-shaped content value with plain form fields: strings become inputs or textareas,
 * numbers and booleans their own controls, arrays get add/remove rows. Used for website copy and legal pages.
 */
export function JsonForm({ value, onChange, path = '' }: { value: Json; onChange: (v: Json) => void; path?: string }) {
  if (Array.isArray(value)) {
    const template = value[0];
    const blank = (): Json => (typeof template === 'string' ? '' : typeof template === 'number' ? 0 : typeof template === 'boolean' ? false : template && typeof template === 'object' ? Object.fromEntries(Object.entries(template).map(([k, v]) => [k, typeof v === 'string' ? '' : Array.isArray(v) ? [] : typeof v === 'number' ? 0 : typeof v === 'boolean' ? false : null])) : '');
    return (
      <div className="json-array">
        {value.map((item, i) => (
          <div key={i} className="json-row">
            <div style={{ flex: 1 }}><JsonForm value={item} onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))} path={`${path}[${i}]`} /></div>
            <div className="json-row-actions">
              <button type="button" className="btn btn-ghost btn-sm" disabled={i === 0} onClick={() => { const a = [...value]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; onChange(a); }} aria-label="Move up">Up</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(value.filter((_, j) => j !== i))}>Remove</button>
            </div>
          </div>
        ))}
        <button type="button" className="btn btn-outline btn-sm" onClick={() => onChange([...value, blank()])}>Add item</button>
      </div>
    );
  }
  if (value && typeof value === 'object') {
    return (
      <div className="json-object">
        {Object.entries(value).map(([k, v]) => (
          <div key={k} className={`field ${v && typeof v === 'object' ? 'json-group' : ''}`}>
            <label htmlFor={`${path}.${k}`}>{label(k)}</label>
            <JsonForm value={v} onChange={(nv) => onChange({ ...value, [k]: nv })} path={`${path}.${k}`} />
          </div>
        ))}
      </div>
    );
  }
  if (typeof value === 'boolean') return <label className="check"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /> Enabled</label>;
  if (typeof value === 'number') return <input id={path} type="number" className="input" value={value} onChange={(e) => onChange(Number(e.target.value))} />;
  const s = value ?? '';
  return s.length > 90 || s.includes('\n')
    ? <textarea id={path} className="input" rows={Math.min(12, Math.max(3, Math.ceil(s.length / 90)))} value={s} onChange={(e) => onChange(e.target.value)} />
    : <input id={path} className="input" value={s} onChange={(e) => onChange(e.target.value)} />;
}

/** A tabbed editor for the top-level sections of a content object, with a working copy and save/reset. */
export function SectionedEditor({ initial, onSave, onReset, title }: { initial: Json; onSave: (v: Json) => Promise<void>; onReset?: () => Promise<void>; title?: string }) {
  const [val, setVal] = useState<Json>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const sections = val && typeof val === 'object' && !Array.isArray(val) ? Object.keys(val) : null;
  const [active, setActive] = useState(sections?.[0] ?? '');
  async function run(fn: () => Promise<void>, text: string) {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ ok: true, text }); } catch (e: any) { setMsg({ ok: false, text: e?.message || 'Failed' }); } finally { setBusy(false); }
  }
  return (
    <div className="card">
      {title && <h2 style={{ fontSize: '1.3rem' }}>{title}</h2>}
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
      {sections && (
        <div className="subtabs">
          {sections.map((s) => <button key={s} type="button" className={s === active ? 'active' : ''} onClick={() => setActive(s)}>{label(s)}</button>)}
        </div>
      )}
      {sections ? <JsonForm value={(val as any)[active]} onChange={(v) => setVal({ ...(val as any), [active]: v })} path={active} /> : <JsonForm value={val} onChange={setVal} />}
      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => onSave(val), 'Saved. The website updates within a couple of minutes.')}>Save</button>
        {onReset && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => run(async () => { await onReset(); window.location.reload(); }, 'Reset to defaults.')}>Reset to default copy</button>}
      </div>
    </div>
  );
}
