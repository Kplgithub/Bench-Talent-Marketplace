import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { checkWorkEmail } from '@benchhire/shared';
import { config } from '../config';
import { one, q } from '../lib/db';
import { badRequest, notFound } from '../lib/errors';
import { sendLater } from '../lib/email';

/**
 * Support chat: a visitor or a signed-in client/company user talks to the support team (admins).
 * It has nothing to do with the client-company chat in services/chat.ts and none of its rules.
 * A visitor is recognised by a random token in an httpOnly cookie; only its hash is stored.
 */
export const SUPPORT_COOKIE = 'bh_support';
const COOKIE_DAYS = 180;

const hash = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

export function shapeSupportMessage(m: any) {
  return { id: m.id, sender: m.sender as 'user' | 'admin', senderName: m.sender === 'admin' ? 'Support team' : m.sender_name ?? null, body: m.body, createdAt: m.created_at };
}

/** The conversation of the person making this request, or null. Signed-in users never fall back to a visitor cookie. */
export async function findMine(req: Request) {
  const u = req.user;
  if (u && u.role !== 'admin') return one('SELECT * FROM support_conversations WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1', [u.id]);
  if (u) return null;
  const token = req.cookies?.[SUPPORT_COOKIE];
  if (!token || typeof token !== 'string') return null;
  return one('SELECT * FROM support_conversations WHERE visitor_token_hash=$1', [hash(token)]);
}

async function messagesOf(conversationId: string) {
  const rows = await q('SELECT * FROM support_messages WHERE conversation_id=$1 ORDER BY created_at ASC LIMIT 500', [conversationId]);
  return rows.map(shapeSupportMessage);
}

/** What the widget shows: the conversation (if any), its messages and how many support replies are unread. */
export async function getMine(req: Request, markSeen: boolean) {
  const c = await findMine(req);
  const me = req.user && req.user.role !== 'admin' ? { name: req.user.name, email: req.user.email } : null;
  if (!c) return { conversation: null, messages: [], unread: 0, me };
  const unread = await one(`SELECT COUNT(*) AS n FROM support_messages WHERE conversation_id=$1 AND sender='admin' AND created_at > COALESCE($2::timestamptz, 'epoch')`, [c.id, c.user_last_read_at]);
  if (markSeen) await q('UPDATE support_conversations SET user_last_read_at=now() WHERE id=$1', [c.id]);
  return {
    conversation: { id: c.id, status: c.status as 'open' | 'closed', name: c.name },
    messages: await messagesOf(c.id),
    unread: markSeen ? 0 : Number(unread?.n ?? 0),
    me,
  };
}

/** A message from the user's side. Starts the conversation on the first message (a visitor gives name + email then). */
export async function postFromUser(req: Request, res: Response, input: { body: string; name?: string; email?: string; pageUrl?: string }) {
  const body = input.body.trim();
  if (!body) throw badRequest('Please write a message.');
  let c = await findMine(req);
  let isNew = false;
  if (!c) {
    const u = req.user && req.user.role !== 'admin' ? req.user : null;
    let name: string, email: string, tokenHash: string | null = null;
    if (u) {
      name = u.name; email = u.email;
    } else {
      name = (input.name ?? '').trim();
      email = (input.email ?? '').trim().toLowerCase();
      if (name.length < 2) throw badRequest('Please enter your name.', 'name');
      const check = checkWorkEmail(email);
      if (!check.ok) throw badRequest(check.message, 'email');
      const token = crypto.randomBytes(32).toString('base64url');
      tokenHash = hash(token);
      res.cookie(SUPPORT_COOKIE, token, { httpOnly: true, secure: config.cookieSecure, sameSite: 'lax', domain: config.cookieDomain, path: '/', maxAge: COOKIE_DAYS * 24 * 3600 * 1000 });
    }
    c = await one(
      `INSERT INTO support_conversations(user_id, visitor_token_hash, name, email, page_url) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [u?.id ?? null, tokenHash, name, email, input.pageUrl?.slice(0, 300) || null],
    );
    isNew = true;
  }
  const m = await one(`INSERT INTO support_messages(conversation_id, sender, body) VALUES ($1,'user',$2) RETURNING *`, [c!.id, body]);
  // A new message opens a closed conversation again, so the team sees it.
  await q(`UPDATE support_conversations SET last_message_at=now(), user_last_read_at=now(), status='open' WHERE id=$1`, [c!.id]);
  if (isNew || c!.status === 'closed') {
    const admins = await q(`SELECT email FROM users WHERE role='admin' AND status='active' AND ('*' = ANY(permissions) OR 'chats' = ANY(permissions))`);
    const vars = { userName: c!.name, userEmail: c!.email, preview: body.slice(0, 300), inboxUrl: `${config.adminSiteUrl}/admin/support?c=${c!.id}` };
    for (const a of admins) sendLater('support_new_chat', a.email, vars);
  }
  return shapeSupportMessage(m);
}

/* ---------------- Admin side ---------------- */

export async function listForAdmin(status: 'open' | 'closed' | 'all') {
  const where = status === 'all' ? '' : 'WHERE c.status=$1';
  const rows = await q(
    `SELECT c.*, u.role AS user_role,
            (SELECT body FROM support_messages m WHERE m.conversation_id=c.id ORDER BY created_at DESC LIMIT 1) AS last_body,
            (SELECT sender FROM support_messages m WHERE m.conversation_id=c.id ORDER BY created_at DESC LIMIT 1) AS last_sender,
            (SELECT COUNT(*) FROM support_messages m WHERE m.conversation_id=c.id AND m.sender='user' AND m.created_at > COALESCE(c.admin_last_read_at, 'epoch')) AS unread
       FROM support_conversations c LEFT JOIN users u ON u.id=c.user_id
       ${where} ORDER BY c.last_message_at DESC LIMIT 300`,
    status === 'all' ? [] : [status],
  );
  return rows.map((c) => ({
    id: c.id, name: c.name, email: c.email, kind: (c.user_role ?? 'visitor') as 'client' | 'company' | 'visitor',
    status: c.status, lastMessageAt: c.last_message_at, lastPreview: c.last_body, lastSender: c.last_sender, unread: Number(c.unread),
  }));
}

export async function getForAdmin(id: string) {
  const c = await one(`SELECT c.*, u.role AS user_role FROM support_conversations c LEFT JOIN users u ON u.id=c.user_id WHERE c.id=$1`, [id]);
  if (!c) throw notFound('Conversation not found.');
  await q('UPDATE support_conversations SET admin_last_read_at=now() WHERE id=$1', [id]);
  return {
    conversation: { id: c.id, name: c.name, email: c.email, kind: c.user_role ?? 'visitor', status: c.status, pageUrl: c.page_url, createdAt: c.created_at, userId: c.user_id },
    messages: await messagesOf(id),
  };
}

export async function replyAsAdmin(adminId: string, id: string, bodyRaw: string) {
  const body = bodyRaw.trim();
  if (!body) throw badRequest('Please write a message.');
  const c = await one('SELECT * FROM support_conversations WHERE id=$1', [id]);
  if (!c) throw notFound('Conversation not found.');
  // Email the user only when they have read everything before this reply, so a few quick replies send one email.
  const waiting = await one(`SELECT 1 FROM support_messages WHERE conversation_id=$1 AND sender='admin' AND created_at > COALESCE($2::timestamptz, 'epoch') LIMIT 1`, [id, c.user_last_read_at]);
  const m = await one(`INSERT INTO support_messages(conversation_id, sender, admin_user_id, body) VALUES ($1,'admin',$2,$3) RETURNING *`, [id, adminId, body]);
  await q(`UPDATE support_conversations SET last_message_at=now(), admin_last_read_at=now(), status='open' WHERE id=$1`, [id]);
  if (!waiting) sendLater('support_reply', c.email, { name: c.name, preview: body.slice(0, 300), chatUrl: `${config.publicSiteUrl}/?support=open` });
  return shapeSupportMessage(m);
}

export async function setStatus(id: string, status: 'open' | 'closed') {
  const r = await q('UPDATE support_conversations SET status=$2 WHERE id=$1 RETURNING id', [id, status]);
  if (!r.length) throw notFound('Conversation not found.');
}
