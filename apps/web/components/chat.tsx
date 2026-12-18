'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSocket } from '@/lib/socket';
import { Icon } from './ui';
import { ApiError, errorMessage, post, req } from '@/lib/client';
import { startCheckout } from './checkout';
import { GuaranteeNote } from './guarantee';
import { REPLACEMENT_REASONS, GUARANTEE } from '@benchhire/shared';
import './deal.css';
import './interview.css';
import { BRAND_NAME, isMeetingLink, newMeetingLink } from '@benchhire/shared';
import { formatDate, formatINR, timeAgo } from '@/lib/format';

export interface ThreadSummary { id: string; developer: { id: string; name: string; roleTitle: string; status: string }; company: { id: string; name: string; slug: string }; client: { name: string; companyName: string | null }; lastMessageAt: string | null; lastPreview: string | null; unread: number; reported: boolean; status: 'active' | 'closed' }
export interface Offer { id: string; status: 'sent' | 'accepted' | 'rejected' | 'withdrawn'; startDate: string; durationMonths: number; engagement: 'full-time' | 'part-time'; ratePaise: number; rateUnit: 'month' | 'hour'; note: string | null; responseNote: string | null; createdAt: string; respondedAt: string | null }
export interface Message { id: string; threadId: string; senderSide: 'client' | 'company'; senderName: string; kind: 'text' | 'interview' | 'offer' | 'system'; body: string; interview: Interview | null; offer?: Offer | null; offerId?: string | null; createdAt: string }
export interface Interview { id?: string; scheduledAt: string; durationMinutes?: number; meetingLink: string; note?: string; status?: 'booked' | 'cancelled'; cancelledBy?: 'client' | 'company' }
export interface Deal { unlocked: boolean; outcome: null | 'hired' | 'not_hired' | 'hired_elsewhere'; outcomeAt: string | null; holdStatus: 'none' | 'held' | 'captured' | 'refund_pending' | 'refunded'; heldPaise: number; replacementOffer?: boolean; guarantee?: Guarantee | null }
export interface Claim { id: string; status: 'open' | 'offered' | 'hired' | 'credit_used' | 'expired'; reasonLabel: string; deadline: string; replacementDeveloperName: string | null; replacementThreadId: string | null }
export interface Guarantee { until: string; canClaim: boolean; claim: Claim | null }
export interface ThreadDetail { thread: { id: string; reported: boolean; status: 'active' | 'closed'; deal?: Deal; developer: { id: string; name: string; roleTitle: string; status: string }; company: { id: string; name: string; slug: string }; client: { name: string; companyName: string | null }; otherSideSeenAt: string | null }; messages: Message[] }


export function ThreadList({ threads, active, base, side }: { threads: ThreadSummary[]; active?: string; base: string; side: 'client' | 'company' }) {
  if (threads.length === 0) return <div className="empty" style={{ padding: 24 }}><h3>No conversations yet</h3></div>;
  return (
    <div className="thread-list">
      {threads.map((t) => (
        <Link key={t.id} href={`${base}/${t.id}`} className={t.id === active ? 'active' : ''}>
          <div className="t"><span>{side === 'client' ? `${t.developer.name} · ${t.company.name}` : `${t.client.name}${t.client.companyName ? `, ${t.client.companyName}` : ''} · ${t.developer.name}`}</span>{t.status === 'closed' && <span className="badge badge-grey">Closed</span>}{t.unread > 0 && <span className="count" style={{ background: 'var(--copper)', color: '#fff', fontSize: '0.72rem', padding: '2px 7px', borderRadius: 999, height: 'fit-content' }}>{t.unread}</span>}</div>
          <div className="p">{t.lastPreview || 'No messages yet'}{t.lastMessageAt ? ` · ${timeAgo(t.lastMessageAt)}` : ''}</div>
        </Link>
      ))}
    </div>
  );
}

export function ChatPane({ initial, side }: { initial: ThreadDetail; side: 'client' | 'company' }) {
  const t = initial.thread;
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>(initial.messages);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [seenAt, setSeenAt] = useState<string | null>(t.otherSideSeenAt);
  const [error, setError] = useState<string | null>(null);
  const [showInterview, setShowInterview] = useState(false);
  const [showOffer, setShowOffer] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reported, setReported] = useState(t.reported);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [showHire, setShowHire] = useState(false);
  const [showNotHiring, setShowNotHiring] = useState(false);
  const [showReplace, setShowReplace] = useState(false);
  const deal = t.deal;
  const open = !deal?.outcome;
  const [connected, setConnected] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const s = getSocket();
    const onConnect = () => { setConnected(true); s.emit('join', t.id); };
    const onMessage = (m: Message) => { if (m.threadId === t.id) { setMessages((prev) => applyOffer(prev.some((x) => x.id === m.id) ? prev : [...prev, m], m)); s.emit('seen', t.id); } };
    const onTyping = (p: { threadId: string; side: string; typing: boolean }) => { if (p.threadId === t.id && p.side !== side) setTyping(p.typing); };
    const onSeen = (p: { threadId: string; side: string; at: string }) => { if (p.threadId === t.id && p.side !== side) setSeenAt(p.at); };
    const onInterview = (p: { threadId: string; messageId: string; interview: Interview }) => { if (p.threadId === t.id) setMessages((prev) => prev.map((x) => (x.id === p.messageId ? { ...x, interview: p.interview } : x))); };
    s.on('connect', onConnect); s.on('message', onMessage); s.on('typing', onTyping); s.on('seen', onSeen); s.on('interview-update', onInterview);
    if (s.connected) onConnect();
    return () => { s.emit('leave', t.id); s.off('connect', onConnect); s.off('message', onMessage); s.off('typing', onTyping); s.off('seen', onSeen); s.off('interview-update', onInterview); };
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
    setError(null); setBlocked(null);
    try {
      const r = await post<{ message: Message }>(`/api/chat/threads/${t.id}/messages`, payload);
      setMessages((prev) => (prev.some((x) => x.id === r.message.id) ? prev : [...prev, r.message]));
      getSocket().emit('typing', t.id, false);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'contact_blocked') setBlocked(e.message); else setError(errorMessage(e));
      throw e;
    }
  }

  async function cancelInterview(m: Message) {
    if (!m.interview?.id) return;
    setError(null);
    try {
      const r = await post<{ messageId: string | null; interview: Interview | null }>(`/api/chat/interviews/${m.interview.id}/cancel`);
      if (r.messageId && r.interview) setMessages((prev) => prev.map((x) => (x.id === r.messageId ? { ...x, interview: r.interview } : x)));
    } catch (e) { setError(errorMessage(e)); }
  }

  async function sendOffer(input: unknown) {
    const r = await post<{ message: Message }>(`/api/chat/threads/${t.id}/offers`, input);
    setMessages((prev) => (prev.some((x) => x.id === r.message.id) ? prev : [...prev, r.message]));
  }
  async function respond(offerId: string, decision: 'accepted' | 'rejected' | 'withdrawn') {
    setError(null);
    try {
      const r = await post<{ message: Message }>(`/api/chat/offers/${offerId}/respond`, { decision });
      setMessages((prev) => applyOffer(prev.some((x) => x.id === r.message.id) ? prev : [...prev, r.message], r.message));
      if (decision === 'accepted') router.refresh();
    } catch (e) { setError(errorMessage(e)); }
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
          {open && side === 'client' && <button className="btn btn-outline btn-sm" onClick={() => setShowInterview(true)}><Icon name="calendar" size={14} /> Schedule interview</button>}
          {open && side === 'client' && t.developer.status === 'listed' && <button className="btn btn-outline btn-sm" onClick={() => setShowOffer(true)}><Icon name="briefcase" size={14} /> Send offer</button>}
          {!reported ? <button className="btn btn-ghost btn-sm" onClick={() => setShowReport(true)}>Report</button> : <span className="badge badge-amber">Reported</span>}
        </div>
      </div>
      {deal && <DealBar deal={deal} side={side} developer={t.developer} onHire={() => setShowHire(true)} onNotHiring={() => setShowNotHiring(true)} onReplace={() => setShowReplace(true)} />}
      <div className="chat-body" ref={bodyRef}>
        {messages.length === 0 && <p className="muted small" style={{ textAlign: 'center' }}>Say hello. Ask about availability, rates and recent work.</p>}
        {messages.map((m) => {
          const day = formatDate(m.createdAt);
          const showDay = day !== lastDay; lastDay = day;
          const mine = m.senderSide === side;
          return (
            <div key={m.id} style={{ display: 'contents' }}>
              {showDay && <div className="day">{day}</div>}
              {m.kind === 'offer' && m.offer ? (
                <OfferCard m={m} offer={m.offer} side={side} onRespond={respond} />
              ) : m.kind === 'system' ? (
                <div className="day" style={{ fontStyle: 'italic' }}>{m.body}</div>
              ) : m.kind === 'interview' && m.interview ? (
                <InterviewCard m={m} iv={m.interview} onCancel={() => cancelInterview(m)} />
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
      {blocked && <div className="chat-blocked" role="alert">{blocked}</div>}
      <form className="chat-foot" onSubmit={submit}>
        <textarea className="textarea" value={text} onChange={(e) => { setBlocked(null); onType(e.target.value); }} placeholder="Write a message" rows={1} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(e); } }} aria-label="Message" />
        <button className="btn btn-primary" type="submit" disabled={!text.trim()}>Send</button>
      </form>
      <p className="chat-guard"><Icon name="shield" size={15} /><span>Do not share phone numbers, emails, links or social handles, in any form. Such messages are blocked, our team is alerted and the account can be suspended. This chat stays here for good.</span></p>

      {showOffer && <OfferModal developer={t.developer.name} onClose={() => setShowOffer(false)} onSend={async (o) => { await sendOffer(o); setShowOffer(false); }} />}
      {showInterview && <InterviewModal threadId={t.id} developer={t.developer.name} onClose={() => setShowInterview(false)} onSend={async (iv) => { await send({ interview: iv }); setShowInterview(false); }} />}
      {showHire && <HireModal developerId={t.developer.id} developer={t.developer.name} roleTitle={t.developer.roleTitle} companyName={t.company.name} onClose={() => setShowHire(false)} onDone={() => { setShowHire(false); router.refresh(); }} />}
      {showNotHiring && <NotHiringModal developerId={t.developer.id} developer={t.developer.name} onClose={() => setShowNotHiring(false)} onDone={() => { setShowNotHiring(false); router.refresh(); }} />}
      {showReplace && <ReplacementModal developerId={t.developer.id} developer={t.developer.name} onClose={() => setShowReplace(false)} onDone={() => { setShowReplace(false); router.refresh(); }} />}
      {showReport && <ReportModal threadId={t.id} onClose={() => setShowReport(false)} onDone={() => { setReported(true); setShowReport(false); }} />}
    </div>
  );
}

/** Where the deal stands. Client: Hire and Not hiring buttons. Company: what happens to the held amount. */
function DealBar({ deal, side, developer, onHire, onNotHiring, onReplace }: { deal: Deal; side: 'client' | 'company'; developer: { name: string; status: string }; onHire: () => void; onNotHiring: () => void; onReplace: () => void }) {
  const held = deal.heldPaise > 0 ? formatINR(deal.heldPaise) : null;
  if (side === 'client') {
    if (deal.outcome === 'hired') {
      const g = deal.guarantee;
      return (
        <div className="deal-bar">
          <span><span className="badge badge-ink">Hired</span> You hired {developer.name}.{g?.claim ? <> <ClaimLine claim={g.claim} side="client" /></> : g?.canClaim ? <> Replacement guarantee until {formatDate(g.until)}.</> : null}</span>
          {g?.canClaim && <span className="actions"><button className="btn btn-ghost btn-sm" onClick={onReplace}>Ask for a replacement</button></span>}
        </div>
      );
    }
    if (deal.outcome === 'not_hired') return <div className="deal-bar"><span>You told the company you are not hiring {developer.name}. You can still chat here.</span></div>;
    if (deal.outcome === 'hired_elsewhere') return <div className="deal-bar"><span>{developer.name} has been hired by another client.</span></div>;
    return (
      <div className="deal-bar">
        <span>{deal.replacementOffer ? <><span className="gt-pill"><Icon name="shield" size={12} /> Replacement</span> No hiring fee for {developer.name}. </> : null}Ready to decide on {developer.name}?</span>
        <span className="actions">
          {developer.status === 'listed' && <button className="btn btn-copper btn-sm" onClick={onHire}><Icon name="check" size={14} /> Hire</button>}
          <button className="btn btn-ghost btn-sm" onClick={onNotHiring}>Not hiring</button>
        </span>
      </div>
    );
  }
  if (deal.outcome === 'hired') return <div className="deal-bar"><span><span className="badge badge-ink">Hired</span> The client hired {developer.name}.{held ? ` The ${held} on hold is now our fee.` : ''}{deal.guarantee?.claim ? <> <ClaimLine claim={deal.guarantee.claim} side="company" /></> : null}</span></div>;
  if (deal.outcome) return <div className="deal-bar"><span>{deal.outcome === 'not_hired' ? 'The client decided not to hire.' : 'The developer was hired by another client.'}{held ? ` Your ${held} ${deal.holdStatus === 'refunded' ? 'has been refunded' : 'is being refunded'} to the account you paid from.` : ''}</span></div>;
  return held ? <div className="deal-bar"><span><Icon name="shield" size={14} /> {held} is on hold. If the client hires, it is our fee. If not, you get it all back.</span></div> : null;
}

function HireModal({ developerId, developer, roleTitle, companyName, onClose, onDone }: { developerId: string; developer: string; roleTitle: string; companyName: string; onClose: () => void; onDone: () => void }) {
  const [quote, setQuote] = useState<{ amountPaise: number; totalPaise: number; gstPercent: number; waived?: 'replacement' | 'credit' | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { req(`/api/client/hire/${developerId}`).then(setQuote).catch((e) => setError(errorMessage(e))); }, [developerId]);
  async function hire() {
    setBusy(true); setError(null);
    try {
      const r = await post(`/api/client/hire/${developerId}/order`);
      if (r?.order) await startCheckout(r.order, r.checkout, `Hire ${developer}`);
      onDone();
    } catch (e) { setError(errorMessage(e)); setBusy(false); }
  }
  const gst = quote ? quote.totalPaise - quote.amountPaise : 0;
  const free = !!quote && quote.totalPaise <= 0;
  const initials = developer.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div className="modal-backdrop co-backdrop" onClick={onClose}>
      <div className="modal co" role="dialog" aria-modal="true" aria-labelledby="hire-title" onClick={(e) => e.stopPropagation()}>
        <div className="co-top">
          <span className="co-secure"><Icon name="lock" size={13} /> Secure checkout</span>
          <button type="button" className="co-x" aria-label="Close" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        <h2 id="hire-title" className="co-title">Complete your hire</h2>
        <ol className="co-steps" aria-label="Steps">
          <li className="done"><span><Icon name="check" size={12} /></span>Shortlisted</li>
          <li className="done"><span><Icon name="check" size={12} /></span>Chatted</li>
          <li className="now"><span>3</span>Pay and hire</li>
        </ol>

        <div className="co-dev">
          <span className="co-avatar" aria-hidden="true">{initials}</span>
          <div>
            <strong>{developer}</strong>
            <div className="small muted">{roleTitle}{companyName ? ` · ${companyName}` : ''}</div>
          </div>
        </div>

        {error && <div className="form-error">{error}</div>}
        {!quote ? (!error && <div className="skeleton" style={{ height: 150, borderRadius: 14 }} />) : (
          <section className="co-summary" aria-label="Order summary">
            <div className="co-sum-head">Order summary</div>
            <dl>
              <dt>Hiring fee</dt><dd>{free ? 'Free' : formatINR(quote.amountPaise)}</dd>
              {quote.waived && <><dt>Replacement guarantee</dt><dd>{quote.waived === 'replacement' ? 'Replacement hire' : 'No reply in 48 hours'}: no fee</dd></>}
              {gst > 0 && <><dt>GST ({quote.gstPercent}%)</dt><dd>{formatINR(gst)}</dd></>}
            </dl>
            <div className="co-total"><span>Total to pay</span><strong>{free ? '₹0' : formatINR(quote.totalPaise)}</strong></div>
          </section>
        )}

        <ul className="co-gets">
          <li><Icon name="check" size={15} /> {developer} is marked as hired for you</li>
          <li><Icon name="check" size={15} /> The company is told straight away</li>
          <li><Icon name="check" size={15} /> Invoice saved in your account</li>
          <li><Icon name="check" size={15} /> Your chat with the company stays open</li>
        </ul>
        <GuaranteeNote compact />

        {!free && (
          <div className="co-methods" aria-label="Ways to pay">
            <span>UPI</span><span>Cards</span><span>Net banking</span><span>Wallets</span>
          </div>
        )}

        <label className="co-agree">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>I understand the hiring fee is not refundable once the hire is confirmed. See the <Link href="/refund-policy" target="_blank">refund policy</Link>.</span>
        </label>

        <button className="btn btn-copper btn-block co-pay" disabled={busy || !quote || !agree} onClick={hire}>
          <Icon name="lock" size={16} /> {busy ? 'Opening payment...' : !quote ? 'Loading...' : free ? 'Confirm hire' : `Pay ${formatINR(quote.totalPaise)} and hire`}
        </button>
        <div className="co-foot">
          <span><Icon name="shield" size={13} /> Payments secured by Razorpay</span>
          <button type="button" className="co-cancel" onClick={onClose}>Not now</button>
        </div>
      </div>
    </div>
  );
}

function NotHiringModal({ developerId, developer, onClose, onDone }: { developerId: string; developer: string; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await post(`/api/client/hire/${developerId}/not-hiring`, { note: note.trim() || undefined }); onDone(); } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2 style={{ fontSize: '1.3rem' }}>Not hiring {developer}?</h2>
        <p className="muted small">We will let the company know. You cannot hire {developer} from this chat after this, but the chat stays open.</p>
        {error && <div className="form-error">{error}</div>}
        <div className="field"><label htmlFor="nh-note">Reason (optional, shared with the company)</label><textarea id="nh-note" className="textarea" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: budget changed, picked another profile" /></div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>Yes, not hiring</button>
        </div>
      </form>
    </div>
  );
}

/** A reply to an offer arrives as a system message carrying the offer's new status; copy it onto the original offer card. */
function applyOffer(list: Message[], m: Message): Message[] {
  if (!m.offerId || !m.offer) return list;
  return list.map((x) => (x.offerId === m.offerId && x.kind === 'offer' ? { ...x, offer: m.offer } : x));
}

const OFFER_LABEL: Record<Offer['status'], string> = { sent: 'Waiting for reply', accepted: 'Accepted', rejected: 'Declined', withdrawn: 'Withdrawn' };

function OfferCard({ m, offer, side, onRespond }: { m: Message; offer: Offer; side: 'client' | 'company'; onRespond: (id: string, d: 'accepted' | 'rejected' | 'withdrawn') => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const act = async (d: 'accepted' | 'rejected' | 'withdrawn') => { setBusy(true); try { await onRespond(offer.id, d); } finally { setBusy(false); } };
  const badge = offer.status === 'accepted' ? 'badge-green' : offer.status === 'sent' ? 'badge-amber' : 'badge-grey';
  return (
    <div className="offer-card" style={{ alignSelf: m.senderSide === side ? 'flex-end' : 'flex-start' }}>
      <div className="title"><span><Icon name="briefcase" size={15} /> Offer</span><span className={`badge ${badge}`}>{OFFER_LABEL[offer.status]}</span></div>
      <dl className="kv" style={{ margin: 0 }}>
        <dt>Start</dt><dd>{formatDate(offer.startDate)}</dd>
        <dt>Duration</dt><dd>{offer.durationMonths} month{offer.durationMonths === 1 ? '' : 's'} · {offer.engagement}</dd>
        <dt>Rate</dt><dd><strong>{formatINR(offer.ratePaise)}</strong> per {offer.rateUnit}</dd>
        {offer.note && <><dt>Note</dt><dd>{offer.note}</dd></>}
        {offer.responseNote && <><dt>Reply</dt><dd>{offer.responseNote}</dd></>}
      </dl>
      {offer.status === 'sent' && side === 'company' && (
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => act('accepted')}>Accept offer</button>
          <button className="btn btn-sm btn-outline" disabled={busy} onClick={() => act('rejected')}>Decline</button>
        </div>
      )}
      {offer.status === 'sent' && side === 'client' && <div><button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => act('withdrawn')}>Withdraw offer</button></div>}
      {offer.status === 'accepted' && <p className="small" style={{ margin: 0, color: 'var(--green)' }}>{side === 'company' ? 'Accepted. The client can now complete the hire.' : 'Accepted. Press Hire at the top of the chat to complete the hire.'}</p>}
      <span className="time">{m.senderName}, {formatDate(m.createdAt, true)}</span>
    </div>
  );
}

function OfferModal({ developer, onClose, onSend }: { developer: string; onClose: () => void; onSend: (o: { startDate: string; durationMonths: number; engagement: string; ratePaise: number; rateUnit: string; note?: string }) => Promise<void> }) {
  const [startDate, setStartDate] = useState('');
  const [months, setMonths] = useState(3);
  const [engagement, setEngagement] = useState('full-time');
  const [rate, setRate] = useState('');
  const [unit, setUnit] = useState('month');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await onSend({ startDate, durationMonths: Number(months), engagement, ratePaise: Math.round(Number(rate) * 100), rateUnit: unit, note: note.trim() || undefined }); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2 style={{ fontSize: '1.3rem' }}>Send an offer for {developer}</h2>
        <p className="muted small">The company sees the offer in this chat and can accept or decline. If they accept, the developer is marked as hired for you.</p>
        {error && <div className="form-error">{error}</div>}
        <div className="form-row">
          <div className="field"><label htmlFor="of-start">Start date</label><input id="of-start" type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} required min={new Date().toISOString().slice(0, 10)} /></div>
          <div className="field"><label htmlFor="of-months">Duration (months)</label><input id="of-months" type="number" className="input" min={1} max={60} value={months} onChange={(e) => setMonths(Number(e.target.value))} required /></div>
        </div>
        <div className="form-row">
          <div className="field"><label htmlFor="of-rate">Rate (₹)</label><input id="of-rate" type="number" className="input" min={0} step={500} value={rate} onChange={(e) => setRate(e.target.value)} required placeholder="150000" /></div>
          <div className="field"><label htmlFor="of-unit">Per</label><select id="of-unit" className="select" value={unit} onChange={(e) => setUnit(e.target.value)}><option value="month">Month</option><option value="hour">Hour</option></select></div>
          <div className="field"><label htmlFor="of-eng">Engagement</label><select id="of-eng" className="select" value={engagement} onChange={(e) => setEngagement(e.target.value)}><option value="full-time">Full-time</option><option value="part-time">Part-time</option></select></div>
        </div>
        <div className="field"><label htmlFor="of-note">Note (optional)</label><textarea id="of-note" className="textarea" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="Working hours, tools, anything the company should know" /></div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>Send offer</button>
        </div>
      </form>
    </div>
  );
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const dayKey = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** The interview as a card in the chat: time in the reader's own time zone, join link, and cancel while it is upcoming. */
function InterviewCard({ m, iv, onCancel }: { m: Message; iv: Interview; onCancel: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const cancelled = iv.status === 'cancelled';
  const mins = iv.durationMinutes;
  const end = mins ? new Date(new Date(iv.scheduledAt).getTime() + mins * 60000).toISOString() : null;
  const upcoming = new Date(end ?? iv.scheduledAt).getTime() > Date.now();
  return (
    <div className={`interview-card${cancelled ? ' cancelled' : ''}`}>
      <div className="title"><Icon name="calendar" size={16} /> {cancelled ? 'Interview cancelled' : 'Interview scheduled'}{cancelled && <span className="badge badge-grey">Cancelled</span>}</div>
      <div className="iv-when">{formatDate(iv.scheduledAt)}, {timeOf(iv.scheduledAt)}{end ? ` to ${timeOf(end)}` : ''}{mins ? <span className="muted"> · {mins} min</span> : null}</div>
      {!cancelled && (
        <div className="iv-actions">
          {upcoming || !iv.id ? <a className="btn btn-copper btn-sm" href={iv.meetingLink} target="_blank" rel="noopener noreferrer">Join call</a> : <span className="small muted">This interview has ended.</span>}
          {iv.id && upcoming && (confirm
            ? <><button className="btn btn-danger btn-sm" disabled={busy} onClick={async () => { setBusy(true); try { await onCancel(); } finally { setBusy(false); setConfirm(false); } }}>Yes, cancel</button><button className="btn btn-ghost btn-sm" onClick={() => setConfirm(false)}>Keep it</button></>
            : <button className="btn btn-ghost btn-sm" onClick={() => setConfirm(true)}>Cancel interview</button>)}
        </div>
      )}
      {!cancelled && <div className="tiny muted iv-link">{iv.meetingLink}</div>}
      {iv.note && <div className="small muted" style={{ marginTop: 4 }}>{iv.note}</div>}
      <span className="time tiny muted">{m.senderName}, {formatDate(m.createdAt, true)}</span>
    </div>
  );
}

interface SlotInfo { hours: { label: string; timeZone: string; slotMinutes: number } | null; availableFrom: string | null; slots: { start: string; end: string }[] }

function InterviewModal({ threadId, developer, onClose, onSend }: { threadId: string; developer: string; onClose: () => void; onSend: (iv: { scheduledAt: string; durationMinutes: number; meetingLink: string; note?: string }) => Promise<void> }) {
  const [info, setInfo] = useState<SlotInfo | null>(null);
  const [mode, setMode] = useState<'slot' | 'other'>('slot');
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:00');
  const [minutes, setMinutes] = useState(30);
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = () => req<SlotInfo>(`/api/chat/threads/${threadId}/slots`).then((r) => {
    setInfo(r);
    if (!r.slots.length) setMode('other');
    setDay((d) => (d && r.slots.some((s) => dayKey(s.start) === d) ? d : r.slots[0] ? dayKey(r.slots[0].start) : null));
  }).catch((e) => { setError(errorMessage(e)); setInfo({ hours: null, availableFrom: null, slots: [] }); setMode('other'); });
  useEffect(() => { load(); }, [threadId]); // eslint-disable-line react-hooks/exhaustive-deps

  const days: string[] = [];
  for (const s of info?.slots ?? []) { const k = dayKey(s.start); if (!days.includes(k)) days.push(k); }
  const daySlots = (info?.slots ?? []).filter((s) => dayKey(s.start) === day);
  const myZone = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : '';
  const linkOk = !link.trim() || isMeetingLink(link);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isMeetingLink(link)) { setError('Add a Google Meet, Zoom, Teams, Jitsi, Webex or Whereby link, or press "Create link".'); return; }
    let scheduledAt: string; let durationMinutes: number;
    if (mode === 'slot') {
      const s = info?.slots.find((x) => x.start === slot);
      if (!s) { setError('Pick a time slot first.'); return; }
      scheduledAt = s.start; durationMinutes = Math.round((new Date(s.end).getTime() - new Date(s.start).getTime()) / 60000);
    } else {
      scheduledAt = new Date(`${date}T${time}`).toISOString(); durationMinutes = minutes;
    }
    setBusy(true);
    try { await onSend({ scheduledAt, durationMinutes, meetingLink: link.trim(), note: note.trim() || undefined }); }
    catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError && err.code === 'slot_taken') { setSlot(null); load(); }
    } finally { setBusy(false); }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal iv-modal" onClick={(e) => e.stopPropagation()} onSubmit={submit} aria-labelledby="iv-title">
        <h2 id="iv-title" style={{ fontSize: '1.3rem' }}>Schedule an interview with {developer}</h2>
        <p className="muted small">Pick a time and add a call link. It is posted into the chat as a card both sides can see, and either side can cancel it.</p>
        {info?.availableFrom && new Date(info.availableFrom).getTime() > Date.now() && <p className="small iv-start"><Icon name="clock" size={14} /> {developer} can start work from {formatDate(info.availableFrom)}.</p>}
        {error && <div className="form-error" role="alert">{error}</div>}
        {!info ? <div className="skeleton" style={{ height: 120, borderRadius: 12 }} /> : (
          <>
            {info.slots.length > 0 && (
              <div className="iv-tabs" role="tablist">
                <button type="button" role="tab" aria-selected={mode === 'slot'} className={mode === 'slot' ? 'on' : ''} onClick={() => setMode('slot')}>Free slots</button>
                <button type="button" role="tab" aria-selected={mode === 'other'} className={mode === 'other' ? 'on' : ''} onClick={() => setMode('other')}>Another time</button>
              </div>
            )}
            {mode === 'slot' && info.slots.length > 0 ? (
              <div className="iv-cal">
                <p className="tiny muted" style={{ margin: 0 }}>Interview times: {info.hours?.label} ({info.hours?.timeZone.replace(/_/g, ' ')}). Shown below in your time{myZone ? ` (${myZone.replace(/_/g, ' ')})` : ''}.</p>
                <div className="iv-days-strip" aria-label="Days">
                  {days.map((k) => {
                    const d = new Date(`${k}T12:00:00`);
                    return (
                      <button type="button" key={k} className={k === day ? 'on' : ''} aria-pressed={k === day} onClick={() => { setDay(k); setSlot(null); }}>
                        <span>{d.toLocaleDateString('en-IN', { weekday: 'short' })}</span><strong>{d.getDate()}</strong><span>{d.toLocaleDateString('en-IN', { month: 'short' })}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="iv-slots" aria-label="Times">
                  {daySlots.map((s) => <button type="button" key={s.start} className={s.start === slot ? 'on' : ''} aria-pressed={s.start === slot} onClick={() => setSlot(s.start)}>{timeOf(s.start)}</button>)}
                </div>
              </div>
            ) : (
              <>
                {info.slots.length === 0 && <p className="small muted iv-none">{info.hours ? 'All interview slots for the next 14 days are booked.' : 'The company has not set interview times for this developer yet.'} Pick a time you agreed in the chat.</p>}
                <div className="form-row">
                  <div className="field"><label htmlFor="iv-date">Date</label><input id="iv-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required min={new Date().toISOString().slice(0, 10)} /></div>
                  <div className="field"><label htmlFor="iv-time">Time</label><input id="iv-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} required /></div>
                  <div className="field"><label htmlFor="iv-len">Length</label><select id="iv-len" className="select" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}><option value={30}>30 min</option><option value={45}>45 min</option><option value={60}>1 hour</option></select></div>
                </div>
              </>
            )}
          </>
        )}
        <div className="field">
          <label htmlFor="iv-link">Call link</label>
          <div className="iv-link-row">
            <input id="iv-link" type="url" className="input" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://meet.google.com/..." required aria-invalid={!linkOk} />
            <button type="button" className="btn btn-outline btn-sm" onClick={() => { setLink(newMeetingLink(BRAND_NAME)); setError(null); }}>Create link</button>
          </div>
          <span className="hint">{linkOk ? 'Paste a Google Meet, Zoom or Teams link, or press Create link for a free video call that opens in the browser.' : 'Only video call links are allowed here (Google Meet, Zoom, Teams, Jitsi, Webex, Whereby).'}</span>
        </div>
        <div className="field"><label htmlFor="iv-note">Note (optional)</label><input id="iv-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="For example: technical round with our lead" /></div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !info || (mode === 'slot' && info.slots.length > 0 && !slot)}>{busy ? 'Booking...' : 'Book interview'}</button>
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

/** Where a replacement claim stands, in one line. */
function ClaimLine({ claim, side }: { claim: Claim; side: 'client' | 'company' }) {
  if (claim.status === 'open') return <>{side === 'client' ? 'You asked for a replacement.' : 'The client asked for a replacement.'} The company has until {formatDate(claim.deadline, true)} to offer one.{side === 'company' ? <> <Link href="/company/requests">Offer a replacement</Link></> : null}</>;
  if (claim.status === 'offered' || claim.status === 'hired') return <>Replacement offered: {claim.replacementThreadId ? <Link href={`/${side}/${side === 'client' ? 'chats' : 'inbox'}/${claim.replacementThreadId}`}>{claim.replacementDeveloperName}</Link> : claim.replacementDeveloperName}{claim.status === 'hired' ? ' (hired)' : ''}.</>;
  if (claim.status === 'expired') return <>No replacement was offered in {GUARANTEE.replyHours} hours. {side === 'client' ? 'Your next hire on the platform has no hiring fee.' : ''}</>;
  return <>Replacement claim closed: the next hire had no hiring fee.</>;
}

function ReplacementModal({ developerId, developer, onClose, onDone }: { developerId: string; developer: string; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState<keyof typeof REPLACEMENT_REASONS>('left');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await post(`/api/client/replacement/${developerId}`, { reason, note: note.trim() || undefined }); onDone(); } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" role="dialog" aria-modal="true" aria-labelledby="rep-title" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2 id="rep-title" style={{ fontSize: '1.25rem', marginTop: 0 }}>Ask for a replacement</h2>
        <p className="small muted">The company gets {GUARANTEE.replyHours} hours to offer a developer with similar skills in place of {developer}. Hiring the replacement has no hiring fee.</p>
        {error && <div className="form-error">{error}</div>}
        <fieldset className="field" style={{ border: 0, padding: 0, margin: '0 0 12px' }}>
          <legend className="small" style={{ fontWeight: 600, marginBottom: 6 }}>What happened?</legend>
          {(Object.keys(REPLACEMENT_REASONS) as (keyof typeof REPLACEMENT_REASONS)[]).map((k) => (
            <label key={k} className="checkbox small" style={{ display: 'flex', gap: 8, marginBottom: 6 }}><input type="radio" name="rep-reason" value={k} checked={reason === k} onChange={() => setReason(k)} /> {REPLACEMENT_REASONS[k]}</label>
          ))}
        </fieldset>
        <div className="field"><label htmlFor="rep-note">Anything the company should know (optional)</label><textarea id="rep-note" className="textarea" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Need someone with the same React and Node skills, can start Monday" /></div>
        <div className="actions" style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-copper" disabled={busy}>{busy ? 'Sending...' : 'Send request'}</button>
        </div>
      </form>
    </div>
  );
}
