'use client';

import { useState } from 'react';

export function TagInput({ value, onChange, suggestions = [], placeholder }: { value: string[]; onChange: (v: string[]) => void; suggestions?: string[]; placeholder?: string }) {
  const [text, setText] = useState('');
  const listId = `tags-${Math.random().toString(36).slice(2, 8)}`;
  function add(raw: string) {
    const t = raw.trim();
    if (!t || value.some((v) => v.toLowerCase() === t.toLowerCase())) return setText('');
    onChange([...value, t]);
    setText('');
  }
  return (
    <div className="input" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: 8 }}>
      {value.map((v) => (
        <span key={v} className="chip soft" style={{ gap: 6 }}>{v}<button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(value.filter((x) => x !== v))} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0, lineHeight: 1, color: 'var(--muted)' }}>×</button></span>
      ))}
      <input list={listId} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(text); } }} onBlur={() => add(text)} placeholder={placeholder} style={{ border: 'none', flex: 1, minWidth: 140, padding: 4, background: 'transparent' }} />
      <datalist id={listId}>{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
    </div>
  );
}
