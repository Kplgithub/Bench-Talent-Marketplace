import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../lib/auth';
import { cancelInterview, threadSlots, closeThread, getMessages, listOffers, listThreads, openThread, postMessage, reportThread, respondOffer, sendOffer } from '../services/chat';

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

chatRouter.post('/threads/:id/close', async (req, res) => {
  await closeThread(requireAuth(req), req.params.id);
  res.json({ ok: true });
});

chatRouter.post('/threads/:id/report', async (req, res) => {
  const { reason } = z.object({ reason: z.string().trim().min(5).max(500) }).parse(req.body);
  await reportThread(requireAuth(req), req.params.id, reason);
  res.json({ ok: true });
});

/* ---------------- Interview calendar ---------------- */

chatRouter.get('/threads/:id/slots', async (req, res) => {
  res.json(await threadSlots(requireAuth(req), req.params.id));
});

chatRouter.post('/interviews/:id/cancel', async (req, res) => {
  res.json(await cancelInterview(requireAuth(req), z.uuid().parse(req.params.id)));
});

/* ---------------- Offers ---------------- */

chatRouter.get('/offers', async (req, res) => {
  res.json({ offers: await listOffers(requireAuth(req)) });
});

chatRouter.post('/threads/:id/offers', async (req, res) => {
  res.status(201).json({ message: await sendOffer(requireAuth(req), req.params.id, req.body) });
});

chatRouter.post('/offers/:id/respond', async (req, res) => {
  const b = z.object({ decision: z.enum(['accepted', 'rejected', 'withdrawn']), note: z.string().trim().max(500).optional() }).parse(req.body);
  res.json({ message: await respondOffer(requireAuth(req), req.params.id, b.decision, b.note) });
});
