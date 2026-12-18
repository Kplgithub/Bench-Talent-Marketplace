'use client';

import { useState } from 'react';
import { del, errorMessage, post } from '@/lib/client';

type Link = { url: string; createdAt: string } | null;

/** One private link to the shortlist that the client can send to their team. */
export function ShareShortlist({ initial }: { initial: Link }) {
  const [link, setLink] = useState<Link>(initial);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  async function run(fn: () => Promise<void>) {
    setBusy(true); setError(''); setCopied(false);
    try { await fn(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  const create = () => run(async () => { const r = await post<{ link: Link }>('/api/client/share-link'); setLink(r.link); });
  const stop = () => run(async () => { await del('/api/client/share-link'); setLink(null); });
  async function copy() {
    if (!link) return;
    try { await navigator.clipboard.writeText(link.url); setCopied(true); } catch { setCopied(false); }
  }

  return (
    <section className="card share-sl" aria-labelledby="share-sl-h">
      <div className="share-sl-text">
        <h2 id="share-sl-h">Share with your team</h2>
        <p className="small muted">Anyone with the link sees each developer's experience, skills and availability. Your name, your company and the developer's company are not shown.</p>
      </div>
      {link ? (
        <div className="share-sl-link">
          <label className="visually-hidden" htmlFor="share-sl-url">Share link</label>
          <input id="share-sl-url" className="input" readOnly value={link.url} onFocus={(e) => e.currentTarget.select()} />
          <div className="share-sl-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={copy} disabled={busy}>{copied ? 'Copied' : 'Copy link'}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={create} disabled={busy}>New link</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={stop} disabled={busy}>Stop sharing</button>
          </div>
          <p className="tiny muted" style={{ margin: 0 }}>New link turns the old one off. The page always shows your shortlist as it is now.</p>
        </div>
      ) : (
        <div className="share-sl-actions"><button type="button" className="btn btn-outline btn-sm" onClick={create} disabled={busy}>Create share link</button></div>
      )}
      {error && <p className="small" role="alert" style={{ color: 'var(--red)', margin: 0 }}>{error}</p>}
    </section>
  );
}
