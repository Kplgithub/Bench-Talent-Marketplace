'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage, post, req } from '@/lib/client';

interface Conv { id: string; name: string; email: string; kind: 'client' | 'company' | 'visitor'; status: 'open' | 'closed'; lastMessageAt: string; lastPreview: string | null; lastSender: 'user' | 'admin' | null; unread: number }
interface Msg { id: string; sender: 'user' | 'admin'; body: string; createdAt: string }
interface Detail { conversation: Conv & { pageUrl: string | null; createdAt: string }; messages: Msg[] }

const KIND: Record<Conv['kind'], string> = { client: 'Client', company: 'Company', visitor: 'Visitor' };
const POLL_MS = 5000;

function when(iso: string) {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

export function SupportInbox({ initialId }: { initialId: string | null }) {
  const [tab, setTab] = useState<'open' | 'closed' | 'all'>('open');
  const [list, setList] = useState<Conv[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(initialId);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const msgsRef = useRef<HTMLDivElement>(null);

  const loadList = useCallback(async () => {
    try { setList((await req<{ conversations: Conv[] }>(`/api/admin/support?status=${tab}`)).conversations); } catch { /* next poll */ }
  }, [tab]);
  const loadDetail = useCallback(async (id: string) => {
    try { setDetail(await req<Detail>(`/api/admin/support/${id}`)); } catch (e) { setError(errorMessage(e)); }
  }, []);

  useEffect(() => { loadList(); }, [loadList]);
  useEffect(() => { setDetail(null); setError(''); if (activeId) loadDetail(activeId); }, [activeId, loadDetail]);
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return;
      loadList();
      if (activeId) loadDetail(activeId);
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [activeId, loadList, loadDetail]);

  const n = detail?.messages.length ?? 0;
  useEffect(() => { if (msgsRef.current) msgsRef.current.scrollTop = msgsRef.current.scrollHeight; }, [n, activeId]);

  async function reply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId || !body.trim() || busy) return;
    setBusy(true); setError('');
    try {
      await post(`/api/admin/support/${activeId}/messages`, { body: body.trim() });
      setBody('');
      await Promise.all([loadDetail(activeId), loadList()]);
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }

  async function setStatus(status: 'open' | 'closed') {
    if (!activeId) return;
    setBusy(true); setError('');
    try {
      await post(`/api/admin/support/${activeId}/status`, { status });
      await Promise.all([loadDetail(activeId), loadList()]);
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }

  const c = detail?.conversation;
  return (
    <div className={`sup ${activeId ? 'has-active' : ''}`}>
      <aside className="sup-list" aria-label="Conversations">
        <div className="subtabs sup-tabs">
          {(['open', 'closed', 'all'] as const).map((t) => (
            <button key={t} type="button" className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>
        {list === null && <div className="sup-skel"><span /><span /><span /></div>}
        {list?.length === 0 && <div className="empty sup-empty"><h3>No {tab === 'all' ? '' : tab} chats</h3><p className="small muted">New chats from the website show here.</p></div>}
        <ul>
          {list?.map((x) => (
            <li key={x.id}>
              <button type="button" className={`sup-item ${x.id === activeId ? 'active' : ''} ${x.unread ? 'unread' : ''}`} onClick={() => setActiveId(x.id)}>
                <span className="sup-item-top"><strong>{x.name}</strong><time>{when(x.lastMessageAt)}</time></span>
                <span className="sup-item-sub">{KIND[x.kind]} · {x.email}</span>
                <span className="sup-item-prev">{x.lastSender === 'admin' ? 'You: ' : ''}{x.lastPreview}</span>
                {x.unread > 0 && <span className="sup-dot" aria-label={`${x.unread} unread`}>{x.unread}</span>}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="sup-thread" aria-label="Conversation">
        {!activeId && <div className="empty sup-empty"><h3>Pick a chat</h3><p className="small muted">Choose a conversation on the left to read and reply.</p></div>}
        {activeId && !detail && !error && <div className="sup-skel"><span /><span /></div>}
        {c && (
          <>
            <header className="sup-head">
              <button type="button" className="btn btn-ghost btn-sm sup-back" onClick={() => setActiveId(null)}>Back</button>
              <div className="sup-who">
                <strong>{c.name}</strong>
                <span className="small muted"><a href={`mailto:${c.email}`}>{c.email}</a> · {KIND[c.kind]}{c.pageUrl ? ` · started on ${c.pageUrl}` : ''}</span>
              </div>
              <span className={`badge ${c.status === 'open' ? 'badge-green' : 'badge-grey'}`}>{c.status}</span>
              {c.status === 'open'
                ? <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => setStatus('closed')}>Close chat</button>
                : <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => setStatus('open')}>Reopen</button>}
            </header>
            <div className="sup-msgs" ref={msgsRef}>
              {detail!.messages.map((m) => (
                <div key={m.id} className={`sup-msg ${m.sender === 'admin' ? 'me' : ''}`}>
                  <div className="sup-bubble">{m.body}</div>
                  <time className="tiny muted">{m.sender === 'admin' ? 'Support team · ' : ''}{new Date(m.createdAt).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</time>
                </div>
              ))}
            </div>
            <form className="sup-reply" onSubmit={reply}>
              {error && <p className="small" style={{ color: 'var(--red)', margin: 0 }} role="alert">{error}</p>}
              <label className="visually-hidden" htmlFor="sup-body">Reply</label>
              <textarea id="sup-body" className="textarea" rows={3} maxLength={4000} placeholder={`Reply to ${c.name}`} value={body} onChange={(e) => setBody(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit(); } }} />
              <div className="sup-reply-row"><span className="tiny muted">Ctrl/Cmd + Enter to send</span><button type="submit" className="btn btn-sm" disabled={busy || !body.trim()}>Send reply</button></div>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
