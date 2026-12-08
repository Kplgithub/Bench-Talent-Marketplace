import type { Server as HttpServer } from 'node:http';
import { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { maskContactDetails } from '@benchhire/shared';
import { config } from '../config';
import { one, q, tx } from '../lib/db';
import { loadUser, readToken, SessionUser } from '../lib/auth';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { sendLater } from '../lib/email';

let io: Server | null = null;

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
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
  return rows.map((t) => ({
    id: t.id,
    developer: { id: t.developer_id, name: t.developer_name, roleTitle: t.role_title, status: t.developer_status },
    company: { id: t.company_id, name: t.company_name, slug: t.company_slug },
    client: { name: t.client_name, companyName: t.client_company },
    lastMessageAt: t.last_message_at,
    lastPreview: t.last_kind === 'interview' ? 'Interview scheduled' : t.last_body,
    unread: Number(t.unread),
    reported: t.reported,
  }));
}

export function shapeMessage(m: any) {
  return { id: m.id, threadId: m.thread_id, senderSide: m.sender_side, senderName: m.sender_name, kind: m.kind, body: m.body, interview: m.interview, createdAt: m.created_at };
}

export async function getMessages(user: SessionUser, threadId: string) {
  const t = await threadFor(user, threadId);
  const [messages, info] = await Promise.all([
    q(`SELECT m.*, u.name AS sender_name FROM messages m JOIN users u ON u.id=m.sender_user_id WHERE m.thread_id=$1 ORDER BY m.created_at ASC LIMIT 500`, [threadId]),
    one(`SELECT d.name AS developer_name, d.role_title, d.status AS developer_status, c.name AS company_name, c.slug AS company_slug, c.id AS company_id, u.name AS client_name, cl.company_name AS client_company
           FROM threads t JOIN developers d ON d.id=t.developer_id JOIN companies c ON c.id=t.company_id JOIN users u ON u.id=t.client_user_id LEFT JOIN clients cl ON cl.user_id=u.id WHERE t.id=$1`, [threadId]),
  ]);
  const col = user.role === 'client' ? 'client_last_read_at' : 'company_last_read_at';
  await q(`UPDATE threads SET ${col}=now() WHERE id=$1`, [threadId]);
  io?.to(`thread:${threadId}`).emit('seen', { threadId, side: sideOf(user), at: new Date().toISOString() });
  return {
    thread: {
      id: t.id, reported: t.reported,
      developer: { id: t.developer_id, name: info?.developer_name, roleTitle: info?.role_title, status: info?.developer_status },
      company: { id: info?.company_id, name: info?.company_name, slug: info?.company_slug },
      client: { name: info?.client_name, companyName: info?.client_company },
      otherSideSeenAt: user.role === 'client' ? t.company_last_read_at : t.client_last_read_at,
    },
    messages: messages.map(shapeMessage),
  };
}

/** One thread per client and developer. Created the first time a client messages from a profile. */
export async function openThread(user: SessionUser, developerId: string) {
  if (user.role !== 'client') throw forbidden('Only clients can start a conversation.');
  const d = await one(`SELECT d.id, d.company_id FROM developers d JOIN companies c ON c.id=d.company_id WHERE d.id=$1 AND d.status='listed' AND c.status='approved'`, [developerId]);
  if (!d) throw notFound('This developer is not available.');
  const t = await one(
    `INSERT INTO threads(client_user_id, company_id, developer_id) VALUES ($1,$2,$3)
     ON CONFLICT (client_user_id, developer_id) DO UPDATE SET developer_id=EXCLUDED.developer_id RETURNING *`,
    [user.id, d.company_id, developerId],
  );
  return t;
}

const interviewSchema = z.object({ scheduledAt: z.string().datetime({ offset: true }), meetingLink: z.string().url().max(500), note: z.string().trim().max(500).optional() });

export async function postMessage(user: SessionUser, threadId: string, input: { body?: string; interview?: unknown }) {
  const t = await threadFor(user, threadId);
  const side = sideOf(user);
  let kind: 'text' | 'interview' = 'text';
  let body = (input.body ?? '').toString().trim();
  let interview: any = null;
  if (input.interview) {
    if (user.role !== 'client') throw forbidden('Interviews are scheduled by the client.');
    const iv = interviewSchema.parse(input.interview);
    if (!/^https:\/\//i.test(iv.meetingLink)) throw badRequest('The meeting link must start with https://');
    kind = 'interview';
    interview = { scheduledAt: iv.scheduledAt, meetingLink: iv.meetingLink, note: iv.note ? maskContactDetails(iv.note) : undefined };
    body = body || 'Interview scheduled';
  } else {
    if (!body) throw badRequest('Write a message first.');
    if (body.length > 4000) throw badRequest('Keep messages under 4000 characters.');
    body = maskContactDetails(body);
  }
  const m = await tx(async (c) => {
    const r = await c.query(
      `INSERT INTO messages(thread_id, sender_user_id, sender_side, kind, body, interview) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [threadId, user.id, side, kind, body, interview ? JSON.stringify(interview) : null],
    );
    await c.query(
      `UPDATE threads SET last_message_at=now(), ${side === 'client' ? 'client_messages=client_messages+1, client_last_read_at=now()' : 'company_messages=company_messages+1, company_last_read_at=now()'} WHERE id=$1`,
      [threadId],
    );
    return r.rows[0];
  });
  const shaped = shapeMessage({ ...m, sender_name: user.name });
  io?.to(`thread:${threadId}`).emit('message', shaped);
  io?.to(`user:${t.client_user_id}`).emit('thread-activity', { threadId });
  io?.to(`company:${t.company_id}`).emit('thread-activity', { threadId });
  await notifyOtherSide(t, side, user.name, kind === 'interview' ? 'Interview scheduled' : body);
  return shaped;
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
  sendLater('chat_new_message', recipient.email, {
    name: recipient.name, senderName, developerName: dev?.name ?? 'a developer', preview: preview.slice(0, 160), threadUrl: `${config.publicSiteUrl}${base}/${t.id}`,
  });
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
        socket.to(`thread:${threadId}`).emit('seen', { threadId, side: sideOf(user), at: new Date().toISOString() });
      } catch { /* ignore */ }
    });
  });
  return io;
}
