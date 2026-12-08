'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { del, errorMessage, post, put, req } from '@/lib/client';

/** A small button that calls one API endpoint, shows errors inline and refreshes the page data. */
export function ActionButton({ path, method = 'POST', body, label, className = 'btn btn-outline btn-sm', confirm, onDone, disabled }: { path: string; method?: 'POST' | 'PUT' | 'DELETE'; body?: unknown; label: string; className?: string; confirm?: string; onDone?: (r: any) => void; disabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [armed, setArmed] = useState(false);
  async function run() {
    if (confirm && !armed) { setArmed(true); return; }
    setBusy(true); setErr(null); setArmed(false);
    try {
      const r = method === 'POST' ? await post(path, body) : method === 'PUT' ? await put(path, body) : await del(path, body);
      onDone?.(r);
      router.refresh();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <button type="button" className={className} disabled={busy || disabled} onClick={run}>{armed ? confirm : busy ? '…' : label}</button>
      {armed && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setArmed(false)}>Cancel</button>}
      {err && <span className="small" style={{ color: 'var(--red)' }}>{err}</span>}
    </span>
  );
}

/** Search box that updates the ?q= parameter of the current admin list. */
export function ListSearch({ placeholder, initial, extra }: { placeholder: string; initial: string; extra?: React.ReactNode }) {
  const router = useRouter();
  return (
    <form className="list-search" onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get('q') as string; const u = new URL(window.location.href); if (v) u.searchParams.set('q', v); else u.searchParams.delete('q'); u.searchParams.delete('page'); router.push(u.pathname + u.search); }}>
      <input name="q" className="input" placeholder={placeholder} defaultValue={initial} />
      <button className="btn btn-outline">Search</button>
      {extra}
    </form>
  );
}

export function Pager({ page, size, total }: { page: number; size: number; total: number }) {
  const router = useRouter();
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  const go = (p: number) => { const u = new URL(window.location.href); u.searchParams.set('page', String(p)); router.push(u.pathname + u.search); };
  return (
    <div className="pager">
      <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => go(page - 1)}>Previous</button>
      <span className="small muted">Page {page} of {pages} · {total} total</span>
      <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => go(page + 1)}>Next</button>
    </div>
  );
}

/** Generic "save JSON object" form hook used by the settings-style pages. */
export function useSave() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function save(fn: () => Promise<unknown>, okText = 'Saved.') {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ ok: true, text: okText }); router.refresh(); } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); } finally { setBusy(false); }
  }
  const Msg = msg ? <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div> : null;
  return { busy, save, Msg, req };
}
