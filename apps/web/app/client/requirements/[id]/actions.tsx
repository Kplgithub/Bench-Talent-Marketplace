'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, post } from '@/lib/client';

export function ToggleRequirement({ id, open }: { id: string; open: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return <button className="btn btn-outline" disabled={busy} onClick={async () => { setBusy(true); try { await post(`/api/client/requirements/${id}/${open ? 'close' : 'reopen'}`); router.refresh(); } finally { setBusy(false); } }}>{open ? 'Close requirement' : 'Reopen'}</button>;
}

/** Email me when a new matching developer is listed. */
export function RequirementAlerts({ id, on }: { id: string; on: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <label className="checkbox small" style={{ alignItems: 'center' }}>
      <input type="checkbox" checked={on} disabled={busy} onChange={async (e) => { setBusy(true); try { await post(`/api/client/requirements/${id}/alerts`, { on: e.target.checked }); router.refresh(); } finally { setBusy(false); } }} />
      Email me when a new matching developer is listed
    </label>
  );
}

export function ProposalActions({ id, status, threadId, developerId, listed }: { id: string; status: string; threadId: string | null; developerId: string; listed: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function setStatus(s: 'shortlisted' | 'declined' | 'sent') {
    setBusy(s); setErr(null);
    try { await post(`/api/client/proposals/${id}/status`, { status: s }); router.refresh(); } catch (e) { setErr(errorMessage(e)); } finally { setBusy(null); }
  }
  async function chat() {
    setBusy('chat'); setErr(null);
    try {
      const r = await post<{ threadId: string | null; shortlisted?: boolean }>(`/api/client/proposals/${id}/chat`);
      if (r.threadId) router.push(`/client/chats/${r.threadId}`);
      else { setErr('Shortlisted. The chat opens as soon as the company accepts.'); setBusy(null); router.refresh(); }
    } catch (e) { setErr(errorMessage(e)); setBusy(null); }
  }
  return (
    <div className="actions" style={{ marginTop: 12 }}>
      {threadId ? <Link href={`/client/chats/${threadId}`} className="btn btn-sm btn-primary">Open chat</Link> : <button className="btn btn-sm btn-primary" disabled={!!busy || !listed} onClick={chat}>Chat with the company</button>}
      {status !== 'shortlisted' && <button className="btn btn-sm btn-outline" disabled={!!busy} onClick={() => setStatus('shortlisted')}>Shortlist</button>}
      {status !== 'declined' ? <button className="btn btn-sm btn-ghost" disabled={!!busy} onClick={() => setStatus('declined')}>Decline</button> : <button className="btn btn-sm btn-ghost" disabled={!!busy} onClick={() => setStatus('sent')}>Undo decline</button>}
      <Link href={`/developers/${developerId}`} className="btn btn-sm btn-ghost">Full profile</Link>
      {err && <span className="tiny" style={{ color: 'var(--red)' }}>{err}</span>}
    </div>
  );
}
