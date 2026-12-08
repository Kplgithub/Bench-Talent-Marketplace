'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { Icon } from './ui';
import { errorMessage, post } from '@/lib/client';
import { formatDate, timeAgo } from '@/lib/format';

export interface ThreadSummary { id: string; developer: { id: string; name: string; roleTitle: string; status: string }; company: { id: string; name: string; slug: string }; client: { name: string; companyName: string | null }; lastMessageAt: string | null; lastPreview: string | null; unread: number; reported: boolean }
export interface Message { id: string; threadId: string; senderSide: 'client' | 'company'; senderName: string; kind: 'text' | 'interview'; body: string; interview: { scheduledAt: string; meetingLink: string; note?: string } | null; createdAt: string }
export interface ThreadDetail { thread: { id: string; reported: boolean; developer: { id: string; name: string; roleTitle: string; status: string }; company: { id: string; name: string; slug: string }; client: { name: string; companyName: string | null }; otherSideSeenAt: string | null }; messages: Message[] }

let socket: Socket | null = null;
function getSocket() {
  if (!socket) {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || (process.env.NEXT_PUBLIC_API_URL && process.env.NEXT_PUBLIC_API_URL.startsWith('http') ? process.env.NEXT_PUBLIC_API_URL : undefined);
    socket = io(url, { withCredentials: true, path: '/socket.io', transports: ['websocket', 'polling'] });
  }
  return socket;
}

export function ThreadList({ threads, active, base, side }: { threads: ThreadSummary[]; active?: string; base: string; side: 'client' | 'company' }) {
  if (threads.length === 0) return <div className="empty" style={{ padding: 24 }}><h3>No conversations yet</h3></div>;
  return (
    <div className="thread-list">
      {threads.map((t) => (
        <Link key={t.id} href={`${base}/${t.id}`} className={t.id === active ? 'active' : ''}>
          <div className="t"><span>{side === 'client' ? `${t.developer.name} · ${t.company.name}` : `${t.client.name}${t.client.companyName ? `, ${t.client.companyName}` : ''} · ${t.developer.name}`}</span>{t.unread > 0 && <span className="count" style={{ background: 'var(--copper)', color: '#fff', fontSize: '0.72rem', padding: '2px 7px', borderRadius: 999, height: 'fit-content' }}>{t.unread}</span>}</div>
          <div className="p">{t.lastPreview || 'No messages yet'}{t.lastMessageAt ? ` · ${timeAgo(t.lastMessageAt)}` : ''}</div>
        </Link>
      ))}
    </div>
  );
}

export function ChatPane({ initial, side }: { initial: ThreadDetail; side: 'client' | 'company' }) {
  const t = initial.thread;
  const [messages, setMessages] = useState<Message[]>(initial.messages);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [seenAt, setSeenAt] = useState<string | null>(t.otherSideSeenAt);
  const [error, setError] = useState<string | null>(null);
  const [showInterview, setShowInterview] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reported, setReported] = useState(t.reported);
  const [connected, setConnected] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const s = getSocket();
    const onConnect = () => { setConnected(true); s.emit('join', t.id); };
    const onMessage = (m: Message) => { if (m.threadId === t.id) { setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m])); s.emit('seen', t.id); } };
    const onTyping = (p: { threadId: string; side: string; typing: boolean }) => { if (p.threadId === t.id && p.side !== side) setTyping(p.typing); };
    const onSeen = (p: { threadId: string; side: string; at: string }) => { if (p.threadId === t.id && p.side !== side) setSeenAt(p.at); };
    s.on('connect', onConnect); s.on('message', onMessage); s.on('typing', onTyping); s.on('seen', onSeen);
    if (s.connected) onConnect();
    return () => { s.emit('leave', t.id); s.off('connect', onConnect); s.off('message', onMessage); s.off('typing', onTyping); s.off('seen', onSeen); };
  }, [t.id, side]);

  useEffect(() => { bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight }); }, [messages.length, typing]);

  function onType(v: string) {
    setText(v);
    const s = getSocket();
    s.emit('typing', t.id, true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => s.emit('typing', t.id, false), 1500);
  }

  async function send(payload: { body?: string; interview?: unknown }) {
    setError(null);
    try {
      const r = await post<{ message: Message }>(`/api/chat/threads/${t.id}/messages`, payload);
      setMessages((prev) => (prev.some((x) => x.id === r.message.id) ? prev : [...prev, r.message]));
      getSocket().emit('typing', t.id, false);
    } catch (e) { setError(errorMessage(e)); throw e; }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText('');
    await send({ body }).catch(() => setText(body));
  }

  const other = side === 'client' ? t.company.name : `${t.client.name}${t.client.companyName ? `, ${t.client.companyName}` : ''}`;
  const lastMine = [...messages].reverse().find((m) => m.senderSide === side);
  const seen = lastMine && seenAt && new Date(seenAt) >= new Date(lastMine.createdAt);

  let lastDay = '';
  return (
    <div className="chat-pane">
      <div className="chat-head">
        <div>
          <strong style={{ color: 'var(--ink)' }}>{other}</strong>
          <div className="small muted">About <Link href={`/developers/${t.developer.id}`}>{t.developer.name}</Link>, {t.developer.roleTitle}{t.developer.status !== 'listed' ? ' (no longer listed)' : ''}</div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {side === 'client' && <button className="btn btn-outline btn-sm" onClick={() => setShowInterview(true)}><Icon name="calendar" size={14} /> Schedule interview</button>}
          {!reported ? <button className="btn btn-ghost btn-sm" onClick={() => setShowReport(true)}>Report</button> : <span className="badge badge-amber">Reported</span>}
        </div>
      </div>
      <div className="chat-body" ref={bodyRef}>
        {messages.length === 0 && <p className="muted small" style={{ textAlign: 'center' }}>Say hello. Ask about availability, rates and recent work.</p>}
        {messages.map((m) => {
          const day = formatDate(m.createdAt);
          const showDay = day !== lastDay; lastDay = day;
          const mine = m.senderSide === side;
          return (
            <div key={m.id} style={{ display: 'contents' }}>
              {showDay && <div className="day">{day}</div>}
              {m.kind === 'interview' && m.interview ? (
                <div className="interview-card">
                  <div className="title"><Icon name="calendar" size={16} /> Interview scheduled</div>
                  <div>{formatDate(m.interview.scheduledAt, true)}</div>
                  <div><a href={m.interview.meetingLink} target="_blank" rel="noopener noreferrer">Open meeting link</a></div>
                  {m.interview.note && <div className="small muted" style={{ marginTop: 4 }}>{m.interview.note}</div>}
                  <span className="time tiny muted">{m.senderName}, {formatDate(m.createdAt, true)}</span>
                </div>
              ) : (
                <div className={`bubble ${mine ? side : side === 'client' ? 'company' : 'client'}`} style={mine ? { alignSelf: 'flex-end', background: 'var(--ink)', color: 'var(--ivory)', borderBottomRightRadius: 4, borderBottomLeftRadius: 14 } : { alignSelf: 'flex-start', background: 'var(--ivory)', color: 'var(--text)', borderBottomLeftRadius: 4, borderBottomRightRadius: 14 }}>
                  {m.body}
                  <span className="time">{new Date(m.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
                </div>
              )}
            </div>
          );
        })}
        {seen && <div className="tiny muted" style={{ alignSelf: 'flex-end' }}>Seen</div>}
      </div>
      <div className="typing">{typing ? `${other} is typing...` : !connected ? 'Connecting...' : ''}</div>
      {error && <div className="form-error" style={{ margin: '0 12px' }}>{error}</div>}
      <form className="chat-foot" onSubmit={submit}>
        <textarea className="textarea" value={text} onChange={(e) => onType(e.target.value)} placeholder="Write a message" rows={1} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(e); } }} aria-label="Message" />
        <button className="btn btn-primary" type="submit" disabled={!text.trim()}>Send</button>
      </form>
      <p className="tiny muted" style={{ padding: '0 14px 10px', margin: 0 }}>Phone numbers, emails and outside links are hidden automatically. Keep the conversation here.</p>

      {showInterview && <InterviewModal onClose={() => setShowInterview(false)} onSend={async (iv) => { await send({ interview: iv }); setShowInterview(false); }} />}
      {showReport && <ReportModal threadId={t.id} onClose={() => setShowReport(false)} onDone={() => { setReported(true); setShowReport(false); }} />}
    </div>
  );
}

function InterviewModal({ onClose, onSend }: { onClose: () => void; onSend: (iv: { scheduledAt: string; meetingLink: string; note?: string }) => Promise<void> }) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:00');
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const scheduledAt = new Date(`${date}T${time}`).toISOString();
      await onSend({ scheduledAt, meetingLink: link.trim(), note: note.trim() || undefined });
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2 style={{ fontSize: '1.3rem' }}>Schedule an interview</h2>
        <p className="muted small">The date, time and meeting link are posted into the chat as a card both sides can see.</p>
        {error && <div className="form-error">{error}</div>}
        <div className="form-row">
          <div className="field"><label htmlFor="iv-date">Date</label><input id="iv-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required min={new Date().toISOString().slice(0, 10)} /></div>
          <div className="field"><label htmlFor="iv-time">Time</label><input id="iv-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} required /></div>
        </div>
        <div className="field"><label htmlFor="iv-link">Meeting link</label><input id="iv-link" type="url" className="input" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://meet.google.com/..." required pattern="https://.*" /></div>
        <div className="field"><label htmlFor="iv-note">Note (optional)</label><input id="iv-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="For example: technical round with our lead" /></div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>Send invite</button>
        </div>
      </form>
    </div>
  );
}

function ReportModal({ threadId, onClose, onDone }: { threadId: string; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await post(`/api/chat/threads/${threadId}/report`, { reason }); onDone(); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2 style={{ fontSize: '1.3rem' }}>Report this conversation</h2>
        <p className="muted small">Our team will review the chat. Use this for abuse, spam or attempts to move the conversation off the platform.</p>
        {error && <div className="form-error">{error}</div>}
        <div className="field"><label htmlFor="rp-reason">What happened?</label><textarea id="rp-reason" className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} required minLength={5} maxLength={500} /></div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-danger" disabled={busy}>Report</button>
        </div>
      </form>
    </div>
  );
}
