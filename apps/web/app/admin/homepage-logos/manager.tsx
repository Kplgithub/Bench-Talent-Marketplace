'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { del, errorMessage, put, req, upload } from '@/lib/client';
import { BRAND } from '@/lib/brand';

interface Logo { id: string; name: string; link: string | null; position: number; visible: boolean; url: string }

export function LogoManager({ heading, defaultHeading, logos }: { heading: string; defaultHeading: string; logos: Logo[] }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [stamp, setStamp] = useState(0);

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ ok: true, text: done }); setStamp(Date.now()); router.refresh(); return true; } catch (x) { setMsg({ ok: false, text: errorMessage(x) }); return false; } finally { setBusy(false); }
  }

  async function saveHeading(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const h = String(new FormData(e.currentTarget).get('heading') ?? '');
    await run(() => put('/api/admin/homepage-logos/heading', { heading: h }), 'Heading saved.');
  }

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const ok = await run(() => upload('/api/admin/homepage-logos', new FormData(form)), 'Logo added.');
    if (ok) form.reset();
  }

  async function save(e: React.FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    f.set('visible', f.get('visible') ? 'true' : 'false');
    const file = f.get('file');
    if (file instanceof File && file.size === 0) f.delete('file');
    await run(() => req(`/api/admin/homepage-logos/${id}`, { method: 'PUT', body: f }), 'Logo saved.');
  }

  return (
    <div className="stack">
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'} role="status">{msg.text}</div>}

      <form className="card" onSubmit={saveHeading}>
        <h2 style={{ fontSize: '1.1rem', marginTop: 0 }}>Heading</h2>
        <div className="field"><label htmlFor="hl-heading">Shown above the logos</label><input id="hl-heading" name="heading" className="input" defaultValue={heading} placeholder={defaultHeading} maxLength={120} /><span className="hint">Leave empty to use &quot;{defaultHeading}&quot;.</span></div>
        <button className="btn btn-primary" disabled={busy}>Save heading</button>
      </form>

      <form className="card" onSubmit={add}>
        <h2 style={{ fontSize: '1.1rem', marginTop: 0 }}>Add a logo</h2>
        <div className="form-row">
          <div className="field"><label htmlFor="hl-name">Company name</label><input id="hl-name" name="name" className="input" required maxLength={120} /></div>
          <div className="field"><label htmlFor="hl-link">Link (optional)</label><input id="hl-link" name="link" className="input" placeholder="https:// or /companies/name" maxLength={500} /></div>
        </div>
        <div className="field" style={{ minWidth: 0 }}><label htmlFor="hl-file">Logo image</label><input id="hl-file" name="file" type="file" accept="image/png,image/jpeg,image/webp" required style={{ maxWidth: '100%' }} /><span className="hint">PNG, JPG or WebP, up to 4 MB. A transparent PNG looks best.</span></div>
        <button className="btn btn-primary" disabled={busy}>Add logo</button>
      </form>

      {logos.length === 0
        ? <p className="muted">No logos added yet. The homepage shows the companies listed on {BRAND}.</p>
        : logos.map((l) => (
          <form key={l.id} className="card hl-row" onSubmit={(e) => save(e, l.id)} data-testid="homepage-logo">
            <div className="hl-preview"><img src={`${l.url}?v=${stamp}`} alt={l.name} /></div>
            <div className="hl-fields">
              <div className="form-row">
                <div className="field"><label htmlFor={`n-${l.id}`}>Company name</label><input id={`n-${l.id}`} name="name" className="input" defaultValue={l.name} required maxLength={120} /></div>
                <div className="field"><label htmlFor={`k-${l.id}`}>Link</label><input id={`k-${l.id}`} name="link" className="input" defaultValue={l.link ?? ''} maxLength={500} /></div>
                <div className="field"><label htmlFor={`p-${l.id}`}>Order (lower first)</label><input id={`p-${l.id}`} name="position" type="number" className="input" defaultValue={l.position} min={0} /></div>
              </div>
              <div className="field" style={{ minWidth: 0 }}><label htmlFor={`f-${l.id}`}>Replace image</label><input id={`f-${l.id}`} name="file" type="file" accept="image/png,image/jpeg,image/webp" style={{ maxWidth: '100%' }} /></div>
              <div className="hl-actions">
                <label className="check"><input type="checkbox" name="visible" defaultChecked={l.visible} /> Show on homepage</label>
                <button className="btn btn-primary btn-sm" disabled={busy}>Save</button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => { if (window.confirm(`Delete the ${l.name} logo?`)) run(() => del(`/api/admin/homepage-logos/${l.id}`), 'Logo deleted.'); }}>Delete</button>
              </div>
            </div>
          </form>
        ))}
      <style>{`
        .hl-row { display: grid; grid-template-columns: 160px minmax(0, 1fr); gap: 18px; align-items: start; }
        .hl-preview { height: 96px; border-radius: 10px; border: 1px solid var(--line); background: var(--ivory-2); display: grid; place-items: center; padding: 12px; }
        .hl-preview img { max-width: 100%; max-height: 72px; object-fit: contain; }
        .hl-actions { display: flex; flex-wrap: wrap; gap: 10px 14px; align-items: center; }
        @media (max-width: 640px) { .hl-row { grid-template-columns: minmax(0, 1fr); } }
      `}</style>
    </div>
  );
}
