'use client';

import { useState } from 'react';
import { errorMessage, put } from '@/lib/client';

export function TemplateEditor({ template, fallback }: { template: { key: string; name: string; subject: string; body: string; placeholders: string[] }; fallback?: { subject: string; body: string } }) {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try { await put(`/api/admin/emails/${template.key}`, { subject, body }); setMsg({ ok: true, text: 'Saved.' }); } catch (x) { setMsg({ ok: false, text: errorMessage(x) }); } finally { setBusy(false); }
  }
  return (
    <form className="card" onSubmit={save}>
      <div className="review-admin-head" style={{ cursor: 'pointer' }} onClick={() => setOpen(!open)}>
        <div><strong>{template.name}</strong><div className="small muted">{template.key} · placeholders: {['siteName', 'siteUrl', ...template.placeholders].map((p) => `{{${p}}}`).join(' ')}</div></div>
        <button type="button" className="btn btn-ghost btn-sm">{open ? 'Close' : 'Edit'}</button>
      </div>
      {open && (
        <div style={{ marginTop: 12 }}>
          {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
          <div className="field"><label htmlFor={`s-${template.key}`}>Subject</label><input id={`s-${template.key}`} className="input" value={subject} onChange={(e) => setSubject(e.target.value)} required /></div>
          <div className="field"><label htmlFor={`b-${template.key}`}>Body (plain text)</label><textarea id={`b-${template.key}`} className="input mono" rows={10} value={body} onChange={(e) => setBody(e.target.value)} required /></div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" disabled={busy}>Save</button>
            {fallback && <button type="button" className="btn btn-ghost" onClick={() => { setSubject(fallback.subject); setBody(fallback.body); }}>Restore default text</button>}
          </div>
        </div>
      )}
    </form>
  );
}
