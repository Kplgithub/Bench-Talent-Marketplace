import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../lib/auth';
import { listNotifications, markAllRead, markRead, removeSubscription, saveSubscription, vapidKeys } from '../services/notifications';

/** The bell for clients and company users, and their browser push opt-in. */
export const notificationsRouter = Router();
notificationsRouter.use(requireRole('client', 'company'));

notificationsRouter.get('/', async (req, res) => {
  res.json(await listNotifications(requireAuth(req).id));
});

notificationsRouter.post('/read-all', async (req, res) => {
  await markAllRead(requireAuth(req).id);
  res.json({ ok: true });
});

notificationsRouter.post('/:id/read', async (req, res) => {
  const { id } = z.object({ id: z.uuid() }).parse(req.params);
  await markRead(requireAuth(req).id, id);
  res.json({ ok: true });
});

notificationsRouter.get('/push/key', async (_req, res) => {
  res.json({ publicKey: (await vapidKeys()).publicKey });
});

const subSchema = z.object({
  endpoint: z.string().url().max(1000).refine((u) => u.startsWith('https://'), 'Push address must use https'),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(4).max(100) }),
});

notificationsRouter.post('/push/subscribe', async (req, res) => {
  const b = subSchema.parse(req.body);
  await saveSubscription(requireAuth(req).id, b, req.get('user-agent'));
  res.status(201).json({ ok: true });
});

notificationsRouter.post('/push/unsubscribe', async (req, res) => {
  const { endpoint } = z.object({ endpoint: z.string().max(1000) }).parse(req.body);
  await removeSubscription(requireAuth(req).id, endpoint);
  res.json({ ok: true });
});
