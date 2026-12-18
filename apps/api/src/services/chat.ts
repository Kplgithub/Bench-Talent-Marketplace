import type { Server as HttpServer } from 'node:http';
import { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { CONTACT_PATTERN_LABEL, detectContactPatterns, maskContactDetails, type ContactPattern } from '@benchhire/shared';
import { config } from '../config';
import { one, q, tx } from '../lib/db';
import { loadUser, readToken, SessionUser } from '../lib/auth';
import { badRequest, forbidden, HttpError, notFound } from '../lib/errors';
import { sendLater } from '../lib/email';
import { recordEvent } from './events';
import { getNotificationSettings, notifyLater, phoneOfCompany, phoneOfUser } from './notify';
import { markGroupRead, notifyCompany, notifyUser } from './notifications';
import { checkBooking, freeSlots, interviewSchema } from './interviews';

let io: Server | null = null;

/** Sends a live event to every open tab of one user. */
export function emitToUser(userId: string, event: string, payload: unknown) {
  io?.to(`user:${userId}`).emit(event, payload);
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

const HIDDEN_COMPANY = { id: '', name: 'The company', slug: '' };

/** Until the company approves the client's request, the client does not learn who the company is. */
async function companyHiddenFrom(user: SessionUser, developerId: string): Promise<boolean> {
  if (user.role !== 'client') return false;
  const r = await one(`SELECT 1 FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2 AND status='approved'`, [user.id, developerId]);
  return !r;
}

export function sideOf(user: SessionUser): 'client' | 'company' {
  return user.role === 'client' ? 'client' : 'company';
}

export async function threadFor(user: SessionUser, threadId: string) {
  const t = await one('SELECT * FROM threads WHERE id=$1', [threadId]);
  if (!t) throw notFound('Conversation not found.');
  const allowed = (user.role === 'client' && t.client_user_id === user.id) || (user.role === 'company' && t.company_id === user.companyId);
  if (!allowed) throw forbidden();
  return t;
}

export async function listThreads(user: SessionUser) {
  const mine = user.role === 'client' ? 't.client_user_id=$1' : 't.company_id=$1';
  const rows = await q(
    `SELECT t.*, d.name AS developer_name, d.role_title, d.status AS developer_status, c.name AS company_name, c.slug AS company_slug, u.name AS client_name, cl.company_name AS client_company,
            (SELECT body FROM messages m WHERE m.thread_id=t.id ORDER BY created_at DESC LIMIT 1) AS last_body,
            (SELECT kind FROM messages m WHERE m.thread_id=t.id ORDER BY created_at DESC LIMIT 1) AS last_kind,
            (SELECT COUNT(*) FROM messages m WHERE m.thread_id=t.id AND m.sender_side<>$2 AND m.created_at > COALESCE(${user.role === 'client' ? 't.client_last_read_at' : 't.company_last_read_at'}, 'epoch')) AS unread
       FROM threads t JOIN developers d ON d.id=t.developer_id JOIN companies c ON c.id=t.company_id JOIN users u ON u.id=t.client_user_id LEFT JOIN clients cl ON cl.user_id=u.id
      WHERE ${mine} ORDER BY t.last_message_at DESC NULLS LAST`,
    [user.role === 'client' ? user.id : user.companyId, sideOf(user)],
  );
  const revealed = user.role === 'client' ? new Set((await q(`SELECT developer_id FROM detail_requests WHERE client_user_id=$1 AND status='approved'`, [user.id])).map((r) => r.developer_id)) : null;
  return rows.map((t) => ({
    id: t.id,
    developer: { id: t.developer_id, name: t.developer_name, roleTitle: t.role_title, status: t.developer_status },
    company: revealed && !revealed.has(t.developer_id) ? HIDDEN_COMPANY : { id: t.company_id, name: t.company_name, slug: t.company_slug },
    client: { name: t.client_name, companyName: t.client_company },
    lastMessageAt: t.last_message_at,
    lastPreview: t.last_kind === 'interview' ? 'Interview scheduled' : t.last_body,
    unread: Number(t.unread),
    reported: t.reported,
    status: t.status as 'active' | 'closed',
  }));
}

/** Sends a message to both sides. A client who has not been approved yet gets a version without the company person's name. */
async function emitMessage(t: any, shaped: ReturnType<typeof shapeMessage>) {
  const approved = await one(`SELECT 1 FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2 AND status='approved'`, [t.client_user_id, t.developer_id]);
  const forClient = !approved && shaped.senderSide === 'company' ? { ...shaped, senderName: 'Company' } : shaped;
  io?.to(`user:${t.client_user_id}`).emit('message', forClient);
  io?.to(`company:${t.company_id}`).emit('message', shaped);
}

export function shapeMessage(m: any) {
  return { id: m.id, threadId: m.thread_id, senderSide: m.sender_side, senderName: m.sender_name, kind: m.kind, body: m.body, interview: m.interview, offer: m.offer ?? null, offerId: m.offer_id ?? null, createdAt: m.created_at };
}

export async function getMessages(user: SessionUser, threadId: string) {
  const t = await threadFor(user, threadId);
  const hidden = await companyHiddenFrom(user, t.developer_id);
  const [messages, info] = await Promise.all([
    q(`SELECT m.*, u.name AS sender_name, CASE WHEN m.offer_id IS NULL THEN NULL ELSE (SELECT ${OFFER_JSON} FROM offers o WHERE o.id=m.offer_id) END AS offer FROM messages m JOIN users u ON u.id=m.sender_user_id WHERE m.thread_id=$1 ORDER BY m.created_at ASC LIMIT 500`, [threadId]),
    one(`SELECT d.name AS developer_name, d.role_title, d.status AS developer_status, c.name AS company_name, c.slug AS company_slug, c.id AS company_id, u.name AS client_name, cl.company_name AS client_company
           FROM threads t JOIN developers d ON d.id=t.developer_id JOIN companies c ON c.id=t.company_id JOIN users u ON u.id=t.client_user_id LEFT JOIN clients cl ON cl.user_id=u.id WHERE t.id=$1`, [threadId]),
  ]);
  const col = user.role === 'client' ? 'client_last_read_at' : 'company_last_read_at';
  await q(`UPDATE threads SET ${col}=now() WHERE id=$1`, [threadId]);
  markGroupRead(user.id, `thread:${threadId}`).catch(() => undefined);
  io?.to(`thread:${threadId}`).emit('seen', { threadId, side: sideOf(user), at: new Date().toISOString() });
  return {
    thread: {
      id: t.id, reported: t.reported, status: t.status as 'active' | 'closed',
      developer: { id: t.developer_id, name: info?.developer_name, roleTitle: info?.role_title, status: info?.developer_status },
      company: hidden ? HIDDEN_COMPANY : { id: info?.company_id, name: info?.company_name, slug: info?.company_slug },
      client: { name: info?.client_name, companyName: info?.client_company },
      otherSideSeenAt: user.role === 'client' ? t.company_last_read_at : t.client_last_read_at,
      deal: await dealOf(t),
    },
    messages: messages.map((m) => shapeMessage(hidden && m.sender_side === 'company' ? { ...m, sender_name: 'Company' } : m)),
  };
}

/** Where the shortlist stands: is the developer hired, did the client say no, and what happened to the held amount. */
async function dealOf(t: any) {
  const r = await one(`SELECT status, outcome, outcome_at, hold_status, amount_paise, replacement_id FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2`, [t.client_user_id, t.developer_id]);
  const { guaranteeForDeal } = await import('./guarantee');
  return {
    unlocked: r?.status === 'approved', outcome: (r?.outcome ?? null) as null | 'hired' | 'not_hired' | 'hired_elsewhere', outcomeAt: r?.outcome_at ?? null, holdStatus: r?.hold_status ?? 'none', heldPaise: r?.amount_paise ?? 0,
    replacementOffer: !!r?.replacement_id,
    guarantee: await guaranteeForDeal(t.client_user_id, t.developer_id),
  };
}

export const OFFER_JSON = `json_build_object('id', o.id, 'status', o.status, 'startDate', o.start_date, 'durationMonths', o.duration_months, 'engagement', o.engagement, 'ratePaise', o.rate_paise, 'rateUnit', o.rate_unit, 'note', o.note, 'responseNote', o.response_note, 'createdAt', o.created_at, 'respondedAt', o.responded_at)`;

/** One thread per client and developer. It exists only after the company has paid to open the chat. */
export async function openThread(user: SessionUser, developerId: string) {
  if (user.role !== 'client') throw forbidden('Only clients can start a conversation.');
  const unlocked = await one(`SELECT 1 FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2 AND status='approved'`, [user.id, developerId]);
  if (!unlocked) throw new HttpError(403, 'Shortlist this developer first. The chat opens as soon as the company accepts your shortlist.', 'chat_locked');
  const d = await one(`SELECT d.id, d.company_id FROM developers d JOIN companies c ON c.id=d.company_id WHERE d.id=$1 AND d.status='listed' AND c.status='approved'`, [developerId]);
  if (!d) throw notFound('This developer is not available.');
  const existing = await one('SELECT id FROM threads WHERE client_user_id=$1 AND developer_id=$2', [user.id, developerId]);
  const t = await one(
    `INSERT INTO threads(client_user_id, company_id, developer_id) VALUES ($1,$2,$3)
     ON CONFLICT (client_user_id, developer_id) DO UPDATE SET status='active', closed_at=NULL, closed_by=NULL RETURNING *`,
    [user.id, d.company_id, developerId],
  );
  if (!existing) recordEvent(d.company_id, 'chat_started', developerId, user.id);
  return t;
}

export async function postMessage(user: SessionUser, threadId: string, input: { body?: string; interview?: unknown }) {
  const t = await threadFor(user, threadId);
  if (t.status === 'closed') throw badRequest('This chat is closed.');
  const side = sideOf(user);
  let kind: 'text' | 'interview' = 'text';
  let body = (input.body ?? '').toString().trim();
  let interview: any = null;
  let booking: Awaited<ReturnType<typeof checkBooking>> | null = null;
  if (input.interview) {
    if (user.role !== 'client') throw forbidden('Interviews are scheduled by the client.');
    const iv = interviewSchema.parse(input.interview);
    booking = await checkBooking(t.developer_id, iv);
    kind = 'interview';
    interview = { scheduledAt: new Date(booking.start).toISOString(), durationMinutes: booking.minutes, meetingLink: iv.meetingLink.trim(), note: iv.note ? maskContactDetails(iv.note) : undefined, status: 'booked' };
    body = body || 'Interview scheduled';
  } else {
    if (!body) throw badRequest('Write a message first.');
    if (body.length > 4000) throw badRequest('Keep messages under 4000 characters.');
    const recent = await q(`SELECT body FROM messages WHERE thread_id=$1 AND sender_user_id=$2 AND kind='text' ORDER BY created_at DESC LIMIT 6`, [threadId, user.id]);
    const patterns = detectContactPatterns(body, recent.map((m) => m.body as string).reverse());
    if (patterns.length) {
      await flagContactAttempt(user, t, body, patterns);
      throw new HttpError(422, 'This message was not sent. Sharing phone numbers, emails, links or other contact details is not allowed and can get your account suspended. Please keep the conversation here.', 'contact_blocked');
    }
    body = maskContactDetails(body);
  }
  const m = await tx(async (c) => {
    const r = await c.query(
      `INSERT INTO messages(thread_id, sender_user_id, sender_side, kind, body, interview) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [threadId, user.id, side, kind, body, interview ? JSON.stringify(interview) : null],
    );
    if (booking) {
      const iv = await c.query(
        `INSERT INTO interviews(thread_id, developer_id, message_id, booked_by, starts_at, ends_at, meeting_link, from_slot) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [threadId, t.developer_id, r.rows[0].id, user.id, new Date(booking.start).toISOString(), new Date(booking.end).toISOString(), interview.meetingLink, booking.fromSlot],
      ).catch((e: any) => { throw e?.code === '23505' ? badRequest('This time was just booked by someone else. Please pick another slot.', 'slot_taken') : e; });
      interview.id = iv.rows[0].id;
      await c.query('UPDATE messages SET interview=$2 WHERE id=$1', [r.rows[0].id, JSON.stringify(interview)]);
      r.rows[0].interview = interview;
    }
    await c.query(
      `UPDATE threads SET last_message_at=now(), ${side === 'client' ? 'client_messages=client_messages+1, client_last_read_at=now()' : 'company_messages=company_messages+1, company_last_read_at=now()'} WHERE id=$1`,
      [threadId],
    );
    return r.rows[0];
  });
  const shaped = shapeMessage({ ...m, sender_name: user.name });
  await emitMessage(t, shaped);
  io?.to(`user:${t.client_user_id}`).emit('thread-activity', { threadId });
  io?.to(`company:${t.company_id}`).emit('thread-activity', { threadId });
  if (kind === 'interview') recordEvent(t.company_id, 'interview', t.developer_id, user.id);
  await notifyOtherSide(t, side, user.name, kind === 'interview' ? 'Interview scheduled' : body);
  bellForMessage(t, side, user.name, kind === 'interview' ? 'Interview scheduled' : body);
  return shaped;
}

/**
 * Bell (and browser push) for the other side of a chat. One entry per chat: new messages update it until it is read.
 * The preview is the saved text, so blocked contact details never reach a notification. A client who has not been
 * approved yet does not see the company person's name, same as in the chat.
 */
function bellForMessage(t: any, senderSide: 'client' | 'company', senderName: string, preview: string) {
  (async () => {
    const dev = await one('SELECT name FROM developers WHERE id=$1', [t.developer_id]);
    const about = dev?.name ? `About ${dev.name}: ` : '';
    const text = preview.length > 120 ? `${preview.slice(0, 117)}...` : preview;
    if (senderSide === 'client') {
      notifyCompany(t.company_id, { kind: 'chat_message', title: `New message from ${senderName}`, body: `${about}${text}`, url: `/company/inbox/${t.id}`, groupKey: `thread:${t.id}` });
    } else {
      const approved = await one(`SELECT 1 FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2 AND status='approved'`, [t.client_user_id, t.developer_id]);
      notifyUser(t.client_user_id, { kind: 'chat_message', title: `New message from ${approved ? senderName : 'the company'}`, body: `${about}${text}`, url: `/client/chats/${t.id}`, groupKey: `thread:${t.id}` });
    }
  })().catch((e) => console.error('[bell] chat', e));
}

/**
 * Saves a blocked message for the admin and emails every active admin straight away, with the message, the pattern
 * found and how many times this account has tried. Suspending is the admin's call (Admin > Chat alerts).
 */
async function flagContactAttempt(user: SessionUser, t: any, body: string, patterns: ContactPattern[]) {
  await q(`INSERT INTO chat_flags(thread_id, user_id, sender_side, body, patterns) VALUES ($1,$2,$3,$4,$5)`, [t.id, user.id, sideOf(user), body.slice(0, 2000), patterns]);
  const [count, dev, admins] = await Promise.all([
    one(`SELECT COUNT(*) AS n FROM chat_flags WHERE user_id=$1`, [user.id]),
    one('SELECT name FROM developers WHERE id=$1', [t.developer_id]),
    q(`SELECT email FROM users WHERE role='admin' AND status='active' AND ('*' = ANY(permissions) OR 'chats' = ANY(permissions))`),
  ]);
  const vars = {
    userName: user.name, userEmail: user.email, side: sideOf(user) === 'client' ? 'client' : 'company',
    patterns: patterns.map((p) => CONTACT_PATTERN_LABEL[p].toLowerCase()).join(', '),
    developerName: dev?.name ?? 'a developer', body: body.slice(0, 500), attempts: Number(count?.n ?? 1),
    alertsUrl: `${config.adminSiteUrl}/admin/chat-alerts`,
  };
  for (const a of admins) sendLater('chat_contact_alert', a.email, vars);
}

/** A centred note in the chat (hire, not hiring). Not counted as a message from either side. */
export async function postNotice(t: any, senderUserId: string, body: string) {
  const m = await one(`INSERT INTO messages(thread_id, sender_user_id, sender_side, kind, body) VALUES ($1,$2,'client','system',$3) RETURNING *`, [t.id, senderUserId, body]);
  await q(`UPDATE threads SET last_message_at=now() WHERE id=$1`, [t.id]);
  const shaped = shapeMessage({ ...m, sender_name: 'System' });
  await emitMessage(t, shaped);
  io?.to(`user:${t.client_user_id}`).emit('thread-activity', { threadId: t.id });
  io?.to(`company:${t.company_id}`).emit('thread-activity', { threadId: t.id });
}

/* ------------------------------------------------------------------------ */
/* Offers: a client sends terms, the company accepts or rejects              */
/* ------------------------------------------------------------------------ */

const offerSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  durationMonths: z.number().int().min(1).max(60),
  engagement: z.enum(['full-time', 'part-time']).default('full-time'),
  ratePaise: z.number().int().min(0).max(100000000000),
  rateUnit: z.enum(['month', 'hour']).default('month'),
  note: z.string().trim().max(1000).optional(),
});

async function postSystemMessage(t: any, user: SessionUser, kind: 'offer' | 'system', body: string, offerId: string | null) {
  const side = sideOf(user);
  const m = await tx(async (c) => {
    const r = await c.query(`INSERT INTO messages(thread_id, sender_user_id, sender_side, kind, body, offer_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`, [t.id, user.id, side, kind, body, offerId]);
    await c.query(`UPDATE threads SET last_message_at=now(), ${side === 'client' ? 'client_messages=client_messages+1, client_last_read_at=now()' : 'company_messages=company_messages+1, company_last_read_at=now()'} WHERE id=$1`, [t.id]);
    return r.rows[0];
  });
  const offer = offerId ? await one(`SELECT ${OFFER_JSON} AS o FROM offers o WHERE o.id=$1`, [offerId]) : null;
  const shaped = shapeMessage({ ...m, sender_name: user.name, offer: offer?.o ?? null });
  await emitMessage(t, shaped);
  io?.to(`user:${t.client_user_id}`).emit('thread-activity', { threadId: t.id });
  io?.to(`company:${t.company_id}`).emit('thread-activity', { threadId: t.id });
  bellForMessage(t, side, user.name, body);
  return shaped;
}

export async function sendOffer(user: SessionUser, threadId: string, input: unknown) {
  if (user.role !== 'client') throw forbidden('Only clients send offers.');
  const t = await threadFor(user, threadId);
  if (t.status === 'closed') throw badRequest('This chat is closed.');
  const b = offerSchema.parse(input);
  const dev = await one(`SELECT d.name, d.status FROM developers d WHERE d.id=$1`, [t.developer_id]);
  if (!dev || dev.status !== 'listed') throw badRequest('This developer is not listed any more.');
  const open = await one(`SELECT id FROM offers WHERE thread_id=$1 AND status='sent'`, [t.id]);
  if (open) throw badRequest('You already have an offer waiting for a reply in this conversation.');
  const o = await one(
    `INSERT INTO offers(thread_id, client_user_id, company_id, developer_id, start_date, duration_months, engagement, rate_paise, rate_unit, note) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [t.id, user.id, t.company_id, t.developer_id, b.startDate, b.durationMonths, b.engagement, b.ratePaise, b.rateUnit, b.note ? maskContactDetails(b.note) : null],
  );
  const shaped = await postSystemMessage(t, user, 'offer', 'Offer sent', o!.id);
  recordEvent(t.company_id, 'offer', t.developer_id, user.id);
  const co = await one('SELECT c.name, u.name AS owner_name, u.email FROM companies c JOIN users u ON u.id=c.owner_user_id WHERE c.id=$1', [t.company_id]);
  if (co) {
    sendLater('offer_received', co.email, { name: co.owner_name, clientName: user.name, developerName: dev.name, startDate: b.startDate, duration: b.durationMonths, threadUrl: `${config.publicSiteUrl}/company/inbox/${t.id}` });
    const ns = await getNotificationSettings();
    if (ns.notifyOnOffer) notifyLater('offer_received', null, `${co.name}: ${user.name} sent an offer for ${dev.name} (start ${b.startDate}, ${b.durationMonths} months). Reply in your inbox: ${config.publicSiteUrl}/company/inbox/${t.id}`);
  }
  return shaped;
}

export async function respondOffer(user: SessionUser, offerId: string, decision: 'accepted' | 'rejected' | 'withdrawn', note?: string) {
  const o = await one('SELECT * FROM offers WHERE id=$1', [offerId]);
  if (!o) throw notFound('Offer not found.');
  const t = await threadFor(user, o.thread_id);
  if (o.status !== 'sent') throw badRequest('This offer has already been answered.');
  if (decision === 'withdrawn' && user.role !== 'client') throw forbidden('Only the client can withdraw an offer.');
  if (decision !== 'withdrawn' && user.role !== 'company') throw forbidden('Only the company can accept or reject an offer.');
  await q(`UPDATE offers SET status=$2, response_note=$3, responded_at=now() WHERE id=$1`, [o.id, decision, note ? maskContactDetails(note) : null]);
  // Accepting an offer does not hire by itself: the client completes the hire (and pays the hire charge) from the chat.
  const label = decision === 'accepted' ? 'Offer accepted' : decision === 'rejected' ? 'Offer declined' : 'Offer withdrawn';
  const shaped = await postSystemMessage(t, user, 'offer', label, o.id);
  const dev = await one('SELECT name FROM developers WHERE id=$1', [o.developer_id]);
  if (decision !== 'withdrawn') {
    const client = await one('SELECT name, email FROM users WHERE id=$1', [o.client_user_id]);
    if (client) {
      sendLater(decision === 'accepted' ? 'offer_accepted' : 'offer_rejected', client.email, { name: client.name, developerName: dev?.name ?? 'the developer', note: note ?? '', threadUrl: `${config.publicSiteUrl}/client/chats/${t.id}` });
      const ns = await getNotificationSettings();
      if (ns.notifyOnOffer) notifyLater(`offer_${decision}`, null, `Your offer for ${dev?.name ?? 'the developer'} was ${decision}. ${config.publicSiteUrl}/client/chats/${t.id}`);
    }
  }
  return shaped;
}

export async function listOffers(user: SessionUser) {
  const mine = user.role === 'client' ? 'o.client_user_id=$1' : 'o.company_id=$1';
  const rows = await q(`SELECT o.*, d.name AS developer_name, c.name AS company_name, u.name AS client_name FROM offers o JOIN developers d ON d.id=o.developer_id JOIN companies c ON c.id=o.company_id JOIN users u ON u.id=o.client_user_id WHERE ${mine} ORDER BY o.created_at DESC LIMIT 200`, [user.role === 'client' ? user.id : user.companyId]);
  const revealedOffers = user.role === 'client' ? new Set((await q(`SELECT developer_id FROM detail_requests WHERE client_user_id=$1 AND status='approved'`, [user.id])).map((r) => r.developer_id)) : null;
  return rows.map((o) => ({ id: o.id, threadId: o.thread_id, status: o.status, startDate: o.start_date, durationMonths: o.duration_months, engagement: o.engagement, ratePaise: o.rate_paise, rateUnit: o.rate_unit, note: o.note, responseNote: o.response_note, createdAt: o.created_at, respondedAt: o.responded_at, developer: { id: o.developer_id, name: o.developer_name }, companyName: revealedOffers && !revealedOffers.has(o.developer_id) ? 'The company' : o.company_name, clientName: o.client_name }));
}

/** Emails the other side, throttled per thread so a quick back-and-forth does not flood an inbox. */
async function notifyOtherSide(t: any, senderSide: 'client' | 'company', senderName: string, preview: string) {
  const throttle = config.chatEmailThrottleMinutes;
  const col = senderSide === 'client' ? 'company_last_emailed_at' : 'client_last_emailed_at';
  const readCol = senderSide === 'client' ? 'company_last_read_at' : 'client_last_read_at';
  const claimed = await one(
    `UPDATE threads SET ${col}=now() WHERE id=$1 AND (${col} IS NULL OR ${col} < now() - make_interval(mins => $2)) RETURNING id`,
    [t.id, throttle],
  );
  if (!claimed) return;
  const recipient = senderSide === 'client'
    ? await one('SELECT u.name, u.email FROM companies c JOIN users u ON u.id=c.owner_user_id WHERE c.id=$1', [t.company_id])
    : await one('SELECT name, email FROM users WHERE id=$1', [t.client_user_id]);
  const dev = await one('SELECT name FROM developers WHERE id=$1', [t.developer_id]);
  if (!recipient) return;
  // Skip the email if the recipient is reading the thread right now.
  const fresh = await one(`SELECT ${readCol} AS r FROM threads WHERE id=$1 AND ${readCol} > now() - interval '30 seconds'`, [t.id]);
  if (fresh) return;
  const base = senderSide === 'client' ? '/company/inbox' : '/client/chats';
  const approved = senderSide === 'company' ? await one(`SELECT 1 FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2 AND status='approved'`, [t.client_user_id, t.developer_id]) : true;
  if (!approved) senderName = 'the company';
  sendLater('chat_new_message', recipient.email, {
    name: recipient.name, senderName, developerName: dev?.name ?? 'a developer', preview: preview.slice(0, 160), threadUrl: `${config.publicSiteUrl}${base}/${t.id}`,
  });
  const ns = await getNotificationSettings();
  if (ns.notifyOnChat) {
    const phone = senderSide === 'client' ? await phoneOfCompany(t.company_id) : await phoneOfUser(t.client_user_id);
    notifyLater('chat_new_message', phone, `New message from ${senderName} about ${dev?.name ?? 'a developer'}: "${preview.slice(0, 80)}" Reply: ${config.publicSiteUrl}${base}/${t.id}`);
  }
}

/* ------------------------------------------------------------------------ */
/* Interview calendar: free slots for the developer, and cancelling a booking */
/* ------------------------------------------------------------------------ */

export async function threadSlots(user: SessionUser, threadId: string) {
  const t = await threadFor(user, threadId);
  return freeSlots(t.developer_id);
}

/** Either side can cancel an upcoming interview. The slot is free again and both sides see the card change. */
export async function cancelInterview(user: SessionUser, interviewId: string) {
  const iv = await one('SELECT * FROM interviews WHERE id=$1', [interviewId]);
  if (!iv) throw notFound('Interview not found.');
  const t = await threadFor(user, iv.thread_id);
  if (iv.status !== 'booked') throw badRequest('This interview is already cancelled.');
  if (new Date(iv.ends_at).getTime() < Date.now()) throw badRequest('This interview has already happened.');
  await q(`UPDATE interviews SET status='cancelled', cancelled_by=$2, cancelled_at=now() WHERE id=$1`, [iv.id, user.id]);
  const m = iv.message_id
    ? await one(`UPDATE messages SET interview = interview || jsonb_build_object('status','cancelled','cancelledBy',$2::text) WHERE id=$1 RETURNING *, (SELECT name FROM users WHERE id=sender_user_id) AS sender_name`, [iv.message_id, sideOf(user)])
    : null;
  if (m) {
    const shaped = shapeMessage(m);
    io?.to(`user:${t.client_user_id}`).emit('interview-update', { threadId: t.id, messageId: m.id, interview: shaped.interview });
    io?.to(`company:${t.company_id}`).emit('interview-update', { threadId: t.id, messageId: m.id, interview: shaped.interview });
  }
  const who = sideOf(user) === 'client' ? 'the client' : 'the company';
  await postNotice(t, user.id, `The interview was cancelled by ${who}. The time slot is free again.`);
  await notifyOtherSide(t, sideOf(user), user.name, 'Interview cancelled');
  return { messageId: m?.id ?? null, interview: m?.interview ?? null };
}

/** Chats stay open for good once the company has paid, so they cannot be closed. */
export async function closeThread(user: SessionUser, threadId: string) {
  await threadFor(user, threadId);
  throw badRequest('Chats stay open for good, so you can always come back to this conversation.');
}

export async function reportThread(user: SessionUser, threadId: string, reason: string) {
  await threadFor(user, threadId);
  await q('UPDATE threads SET reported=true, report_reason=$2, reported_by=$3, reported_at=now() WHERE id=$1', [threadId, reason, user.id]);
}

export function attachSocket(server: HttpServer) {
  io = new Server(server, { cors: { origin: config.corsOrigins, credentials: true }, path: '/socket.io' });
  io.use(async (socket, next) => {
    const cookies = parseCookies(socket.handshake.headers.cookie);
    const t = readToken(cookies[config.cookieName]);
    const user = t ? await loadUser(t.sub) : null;
    if (!user || (user.role !== 'client' && user.role !== 'company')) return next(new Error('unauthorized'));
    (socket as any).user = user;
    next();
  });
  io.on('connection', (socket: Socket) => {
    const user: SessionUser = (socket as any).user;
    socket.join(`user:${user.id}`);
    if (user.companyId) socket.join(`company:${user.companyId}`);

    socket.on('join', async (threadId: string, ack?: (r: any) => void) => {
      try {
        await threadFor(user, String(threadId));
        socket.join(`thread:${threadId}`);
        ack?.({ ok: true });
      } catch (e: any) {
        ack?.({ ok: false, error: e.message });
      }
    });
    socket.on('leave', (threadId: string) => socket.leave(`thread:${threadId}`));
    socket.on('typing', (threadId: string, typing: boolean) => {
      if (socket.rooms.has(`thread:${threadId}`)) socket.to(`thread:${threadId}`).emit('typing', { threadId, side: sideOf(user), typing: !!typing });
    });
    socket.on('message', async (payload: { threadId: string; body?: string; interview?: unknown }, ack?: (r: any) => void) => {
      try {
        const m = await postMessage(user, String(payload?.threadId), { body: payload?.body, interview: payload?.interview });
        ack?.({ ok: true, message: m });
      } catch (e: any) {
        ack?.({ ok: false, error: e?.issues?.[0]?.message ?? e.message });
      }
    });
    socket.on('seen', async (threadId: string) => {
      try {
        const t = await threadFor(user, String(threadId));
        const col = user.role === 'client' ? 'client_last_read_at' : 'company_last_read_at';
        await q(`UPDATE threads SET ${col}=now() WHERE id=$1`, [t.id]);
        markGroupRead(user.id, `thread:${t.id}`).catch(() => undefined);
        socket.to(`thread:${threadId}`).emit('seen', { threadId, side: sideOf(user), at: new Date().toISOString() });
      } catch { /* ignore */ }
    });
  });
  return io;
}
