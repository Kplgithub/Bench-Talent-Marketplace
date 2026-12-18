import webpush from 'web-push';
import { config } from '../config';
import { one, q } from '../lib/db';
import { getSetting, putSetting } from '../lib/settings';
import { emitToUser } from './chat';

/**
 * In-site notifications (the bell) for clients and company users, plus optional browser push.
 * Every function here is safe to call fire-and-forget: a notification problem never breaks the user's action.
 */

export type NotificationKind =
  | 'chat_message'
  | 'shortlist_new'
  | 'shortlist_approved'
  | 'shortlist_declined'
  | 'hired'
  | 'not_hiring'
  | 'review_request'
  | 'review_received'
  | 'review_live';

export interface NewNotification {
  kind: NotificationKind;
  title: string;
  body?: string;
  /** Site path, for example /client/chats/<id>. */
  url?: string;
  /** Unread notifications with the same key are merged into one row (used for chats). */
  groupKey?: string;
}

export function shapeNotification(n: any) {
  return { id: n.id, kind: n.kind, title: n.title, body: n.body, url: n.url, count: n.count, read: !!n.read_at, createdAt: n.created_at };
}

export async function unreadCount(userId: string): Promise<number> {
  const r = await one(`SELECT COUNT(*) AS n FROM notifications WHERE user_id=$1 AND read_at IS NULL`, [userId]);
  return Number(r?.n ?? 0);
}

export async function listNotifications(userId: string, limit = 30) {
  const rows = await q(`SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT $2`, [userId, limit]);
  return { items: rows.map(shapeNotification), unread: await unreadCount(userId) };
}

export async function markRead(userId: string, id: string) {
  await q(`UPDATE notifications SET read_at=now() WHERE id=$1 AND user_id=$2 AND read_at IS NULL`, [id, userId]);
  emitToUser(userId, 'notification-count', { unread: await unreadCount(userId) });
}

export async function markAllRead(userId: string) {
  await q(`UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL`, [userId]);
  emitToUser(userId, 'notification-count', { unread: 0 });
}

/** Opening a chat marks its bell entry as read. */
export async function markGroupRead(userId: string, groupKey: string) {
  const r = await q(`UPDATE notifications SET read_at=now() WHERE user_id=$1 AND group_key=$2 AND read_at IS NULL RETURNING id`, [userId, groupKey]);
  if (r.length) emitToUser(userId, 'notification-count', { unread: await unreadCount(userId) });
}

async function createFor(userId: string, n: NewNotification) {
  const body = (n.body ?? '').slice(0, 300);
  const row = n.groupKey
    ? await one(
        `INSERT INTO notifications(user_id, kind, title, body, url, group_key) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (user_id, group_key) WHERE read_at IS NULL AND group_key IS NOT NULL
         DO UPDATE SET title=EXCLUDED.title, body=EXCLUDED.body, url=EXCLUDED.url, count=notifications.count+1, created_at=now()
         RETURNING *`,
        [userId, n.kind, n.title, body, n.url ?? null, n.groupKey],
      )
    : await one(`INSERT INTO notifications(user_id, kind, title, body, url) VALUES ($1,$2,$3,$4,$5) RETURNING *`, [userId, n.kind, n.title, body, n.url ?? null]);
  if (!row) return;
  emitToUser(userId, 'notification', { item: shapeNotification(row), unread: await unreadCount(userId) });
  await sendPush(userId, { title: n.title, body, url: n.url ?? '/', tag: n.groupKey ?? row.id });
}

async function notifyUsers(userIds: string[], n: NewNotification) {
  for (const id of new Set(userIds)) await createFor(id, n);
}

/** Fire-and-forget: one client or company user. */
export function notifyUser(userId: string | null | undefined, n: NewNotification) {
  if (!userId) return;
  notifyUsers([userId], n).catch((e) => console.error('[bell]', n.kind, e));
}

/** Fire-and-forget: everyone on a company's team (owner and members). */
export function notifyCompany(companyId: string | null | undefined, n: NewNotification) {
  if (!companyId) return;
  (async () => {
    const rows = await q(`SELECT cm.user_id FROM company_members cm JOIN users u ON u.id=cm.user_id WHERE cm.company_id=$1 AND u.status='active'`, [companyId]);
    await notifyUsers(rows.map((r) => r.user_id as string), n);
  })().catch((e) => console.error('[bell]', n.kind, e));
}

/* ------------------------------------------------------------------------ */
/* Browser push (opt-in)                                                     */
/* ------------------------------------------------------------------------ */

let vapid: { publicKey: string; privateKey: string } | null = null;

/** Keys come from VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY, otherwise they are made once and kept in settings. */
export async function vapidKeys() {
  if (vapid) return vapid;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    vapid = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  } else {
    let saved = await getSetting<{ publicKey: string; privateKey: string } | null>('web_push_vapid', null);
    if (!saved?.publicKey) {
      saved = webpush.generateVAPIDKeys();
      await putSetting('web_push_vapid', saved);
    }
    vapid = saved;
  }
  const mail = /<([^>]+)>/.exec(config.mail.from)?.[1] ?? config.mail.from;
  const subject = process.env.VAPID_SUBJECT || (/^https:/.test(config.publicSiteUrl) ? config.publicSiteUrl : `mailto:${mail.includes('@') ? mail : 'no-reply@example.com'}`);
  webpush.setVapidDetails(subject, vapid.publicKey, vapid.privateKey);
  return vapid;
}

export async function saveSubscription(userId: string, sub: { endpoint: string; keys: { p256dh: string; auth: string } }, userAgent?: string) {
  await q(
    `INSERT INTO push_subscriptions(user_id, endpoint, p256dh, auth, user_agent) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (endpoint) DO UPDATE SET user_id=EXCLUDED.user_id, p256dh=EXCLUDED.p256dh, auth=EXCLUDED.auth, user_agent=EXCLUDED.user_agent`,
    [userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, (userAgent ?? '').slice(0, 300)],
  );
}

export async function removeSubscription(userId: string, endpoint: string) {
  await q(`DELETE FROM push_subscriptions WHERE user_id=$1 AND endpoint=$2`, [userId, endpoint]);
}

async function sendPush(userId: string, payload: { title: string; body: string; url: string; tag: string }) {
  const subs = await q(`SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id=$1`, [userId]);
  if (!subs.length) return;
  await vapidKeys();
  const data = JSON.stringify({ ...payload, url: payload.url.startsWith('/') ? payload.url : '/' });
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, data, { TTL: 60 * 60 * 24, urgency: 'normal', timeout: 10000 });
      await q(`UPDATE push_subscriptions SET last_used_at=now() WHERE id=$1`, [s.id]);
    } catch (e: any) {
      // 404/410: the browser dropped the subscription (blocked or site data cleared).
      if (e?.statusCode === 404 || e?.statusCode === 410) await q(`DELETE FROM push_subscriptions WHERE id=$1`, [s.id]);
      else if (!config.isProd) console.error('[push]', e?.statusCode ?? '', e?.body ?? e?.message ?? e);
    }
  }
}
