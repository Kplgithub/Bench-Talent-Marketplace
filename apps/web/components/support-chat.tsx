'use client';

import './support-chat.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage, post, req } from '@/lib/client';
import { Icon } from './ui';

interface Msg { id: string; sender: 'user' | 'admin'; body: string; createdAt: string }
interface State {
  conversation: { id: string; status: 'open' | 'closed'; name: string } | null;
  messages: Msg[];
  unread: number;
  me: { name: string; email: string } | null;
}

const OPEN_POLL_MS = 4000;
const CLOSED_POLL_MS = 60000;

function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/**
 * Support chat button for the website and the client/company areas. Visitors give a name and work email
 * on the first message; signed-in users just write. Replies come from the support team in Admin > Support chat.
 */
export function SupportChat() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State | null>(null);
  const [body, setBody] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [hp, setHp] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launchRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async (seen: boolean) => {
    try {
      setState(await req<State>(`/api/support${seen ? '?seen=1' : ''}`));
    } catch { /* keep the last state; the next poll tries again */ }
  }, []);

  // First check after the page has settled, so the widget never slows the page down.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('support') === 'open') setOpen(true);
    const t = window.setTimeout(() => load(false), 2500);
    return () => window.clearTimeout(t);
  }, [load]);

  // Poll: often while the panel is open, rarely for the unread badge while it is closed.
  useEffect(() => {
    if (open) load(true);
    if (!open && !state?.conversation) return;
    const id = window.setInterval(() => { if (!document.hidden) load(open); }, open ? OPEN_POLL_MS : CLOSED_POLL_MS);
    return () => window.clearInterval(id);
  }, [open, load, state?.conversation]);

  const count = state?.messages.length ?? 0;
  useEffect(() => {
    if (open && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [open, count]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); launchRef.current?.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => { window.clearTimeout(t); window.removeEventListener('keydown', onKey); };
  }, [open]);

  const needsDetails = !!state && !state.conversation && !state.me;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    setError('');
    try {
      await post('/api/support/messages', { body: text, website: hp, pageUrl: window.location.pathname, ...(needsDetails ? { name, email } : {}) });
      setBody('');
      await load(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  const unread = !open ? state?.unread ?? 0 : 0;
  const closed = state?.conversation?.status === 'closed';

  return (
    <>
      <button
        ref={launchRef}
        type="button"
        className={`sc-launch ${open ? 'is-open' : ''}`}
        aria-label={open ? 'Close support chat' : unread ? `Support chat, ${unread} new ${unread === 1 ? 'reply' : 'replies'}` : 'Chat with support'}
        aria-expanded={open}
        aria-controls="support-chat"
        onClick={() => setOpen((o) => !o)}
      >
        {open ? <Icon name="close" size={22} /> : <Icon name="chat" size={22} />}
        {!open && <span className="sc-launch-label">Help</span>}
        {unread > 0 && <span className="sc-badge" aria-hidden="true">{unread}</span>}
      </button>

      {open && (
        <section id="support-chat" className="sc-panel" role="dialog" aria-label="Support chat">
          <header className="sc-head">
            <div>
              <strong>Chat with us</strong>
              <span>Our support team usually replies within a few hours.</span>
            </div>
            <button type="button" className="sc-x" aria-label="Close support chat" onClick={() => { setOpen(false); launchRef.current?.focus(); }}><Icon name="close" size={18} /></button>
          </header>

          <div className="sc-body" ref={listRef} aria-live="polite">
            {!state && <div className="sc-loading" aria-label="Loading"><span /><span /><span /></div>}
            {state && (
              <>
                <div className="sc-msg sc-admin">
                  <div className="sc-bubble">Hi{state.me ? ` ${state.me.name.split(' ')[0]}` : ''}! Ask us anything about hiring developers, listing your bench, payments or your account.</div>
                </div>
                {state.messages.map((m) => (
                  <div key={m.id} className={`sc-msg ${m.sender === 'admin' ? 'sc-admin' : 'sc-user'}`}>
                    {m.sender === 'admin' && <span className="sc-who">Support team</span>}
                    <div className="sc-bubble">{m.body}</div>
                    <time className="sc-time" dateTime={m.createdAt}>{timeOf(m.createdAt)}</time>
                  </div>
                ))}
                {state.conversation && state.messages.length > 0 && !state.messages.some((m) => m.sender === 'admin') && (
                  <p className="sc-note">Thanks! We have your message. We will reply here and by email.</p>
                )}
                {closed && <p className="sc-note">This chat was closed. Send a message to open it again.</p>}
              </>
            )}
          </div>

          {state && (
            <form className="sc-form" onSubmit={send}>
              {needsDetails && (
                <div className="sc-details">
                  <label className="visually-hidden" htmlFor="sc-name">Your name</label>
                  <input id="sc-name" className="input" placeholder="Your name" autoComplete="name" required minLength={2} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
                  <label className="visually-hidden" htmlFor="sc-email">Work email</label>
                  <input id="sc-email" className="input" type="email" placeholder="Work email" autoComplete="email" required maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
              )}
              <input className="sc-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={hp} onChange={(e) => setHp(e.target.value)} />
              {error && <p className="sc-error" role="alert">{error}</p>}
              <div className="sc-compose">
                <label className="visually-hidden" htmlFor="sc-input">Message</label>
                <textarea
                  id="sc-input"
                  ref={inputRef}
                  rows={1}
                  maxLength={2000}
                  placeholder="Write your message"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit(); } }}
                />
                <button type="submit" className="sc-send" aria-label="Send message" disabled={sending || !body.trim()}><Icon name="arrow" size={18} /></button>
              </div>
            </form>
          )}
        </section>
      )}
    </>
  );
}
