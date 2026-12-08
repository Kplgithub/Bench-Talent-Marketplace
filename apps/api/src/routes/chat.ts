import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../lib/auth';
import { getMessages, listThreads, openThread, postMessage, reportThread } from '../services/chat';

export const chatRouter = Router();
chatRouter.use(requireRole('client', 'company'));

chatRouter.get('/threads', async (req, res) => {
  res.json({ threads: await listThreads(requireAuth(req)) });
});

chatRouter.post('/threads', async (req, res) => {
  const { developerId } = z.object({ developerId: z.uuid() }).parse(req.body);
  const t = await openThread(requireAuth(req), developerId);
  res.status(201).json({ threadId: t.id });
});

chatRouter.get('/threads/:id', async (req, res) => {
  res.json(await getMessages(requireAuth(req), req.params.id));
});

chatRouter.post('/threads/:id/messages', async (req, res) => {
  const b = z.object({ body: z.string().optional(), interview: z.any().optional() }).parse(req.body);
  res.status(201).json({ message: await postMessage(requireAuth(req), req.params.id, b) });
});

chatRouter.post('/threads/:id/report', async (req, res) => {
  const { reason } = z.object({ reason: z.string().trim().min(5).max(500) }).parse(req.body);
  await reportThread(requireAuth(req), req.params.id, reason);
  res.json({ ok: true });
});
