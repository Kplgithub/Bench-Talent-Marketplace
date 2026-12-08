'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Icon } from '@/components/ui';
import { del, errorMessage, post, req, upload } from '@/lib/client';

export function DevRowActions({ dev, approved }: { dev: any; approved: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>) {
    setBusy(true); setError(null);
    try { await fn(); router.refresh(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <div className="actions">
      {(dev.status === 'draft' || dev.status === 'hidden') && <button className="btn btn-sm btn-primary" disabled={busy || !approved} title={approved ? '' : 'Available once your company is approved'} onClick={() => run(() => post(`/api/company/developers/${dev.id}/list`))}>List</button>}
      {dev.status === 'listed' && <button className="btn btn-sm btn-outline" disabled={busy} onClick={() => run(() => post(`/api/company/developers/${dev.id}/hide`))}>Hide</button>}
      {(dev.status === 'listed' || dev.status === 'hidden') && <button className="btn btn-sm btn-outline" disabled={busy} onClick={() => run(() => post(`/api/company/developers/${dev.id}/hired`))}>Mark hired</button>}
      <Link href={`/company/developers/${dev.id}`} className="btn btn-sm btn-ghost">Edit</Link>
      {dev.status !== 'hired' && <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => { if (window.confirm(`Remove ${dev.name} from your list?`)) run(() => del(`/api/company/developers/${dev.id}`)); }}>Remove</button>}
      {error && <div className="tiny" style={{ color: 'var(--red)', width: '100%' }}>{error}</div>}
    </div>
  );
}

export function FindByPeid() {
  const router = useRouter();
  const [peid, setPeid] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  async function find(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      const r = await req(`/api/company/developers/by-peid/${encodeURIComponent(peid.trim())}`);
      router.push(`/company/developers/${r.developer.id}`);
    } catch (err) { setMsg(errorMessage(err)); }
  }
  return (
    <form onSubmit={find} style={{ display: 'flex', gap: 8, alignItems: 'center', marginLeft: 'auto' }}>
      <input className="input" value={peid} onChange={(e) => setPeid(e.target.value)} placeholder="Find by PEID" aria-label="Find by PEID" style={{ width: 160 }} />
      <button className="btn btn-outline" type="submit" disabled={!peid.trim()}>Find</button>
      {msg && <span className="tiny" style={{ color: 'var(--red)' }}>{msg}</span>}
    </form>
  );
}

export function BulkUpload() {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const form = new FormData(); form.append('file', f);
    setBusy(true); setError(null); setResult(null);
    try { setResult(await upload('/api/company/developers/bulk', form)); router.refresh(); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); e.target.value = ''; }
  }
  return (
    <>
      <button className="btn btn-outline" onClick={() => ref.current?.click()} disabled={busy}><Icon name="upload" size={16} /> {busy ? 'Uploading...' : 'Bulk upload'}</button>
      <input ref={ref} type="file" accept=".csv,.xlsx" hidden onChange={onFile} />
      {(result || error) && (
        <div className="modal-backdrop" onClick={() => { setResult(null); setError(null); }}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: '1.3rem' }}>Bulk upload</h2>
            {error && <div className="form-error">{error}</div>}
            {result && (
              <>
                <p>{result.added} developer{result.added === 1 ? '' : 's'} added, {result.failed} failed.</p>
                {result.failed > 0 && <ul className="small" style={{ paddingLeft: 18 }}>{result.results.filter((r: any) => !r.ok).map((r: any) => <li key={r.row}>Row {r.row} ({r.name || 'no name'}): {r.error}</li>)}</ul>}
              </>
            )}
            <p className="small muted">Columns: name, email, mobile, peid, role_title, experience_years, skills (Angular:3; TypeScript:2), education (Degree | Institute | Year; ...), projects (Name: description [Tech; Tech]; ...). <a href="/api/company/developers-template.csv">Download the template</a>.</p>
            <button className="btn btn-primary" onClick={() => { setResult(null); setError(null); }}>Close</button>
          </div>
        </div>
      )}
    </>
  );
}
