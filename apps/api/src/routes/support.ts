import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { getMine, postFromUser } from '../services/support';

/** Support chat for the website: visitors and signed-in clients/companies talk to the support team. */
export const supportRouter = Router();

const sendLimiter = rateLimit({ windowMs: 60 * 1000, limit: Number(process.env.SUPPORT_RATE_LIMIT) || 20, standardHeaders: true, legacyHeaders: false, message: { error: 'You are sending messages too fast. Please wait a minute.' } });

supportRouter.get('/', async (req, res) => {
  res.json(await getMine(req, req.query.seen === '1'));
});

supportRouter.post('/messages', sendLimiter, async (req, res) => {
  const b = z
    .object({
      body: z.string().trim().min(1, 'Please write a message.').max(2000),
      name: z.string().trim().max(100).optional(),
      email: z.string().trim().max(200).optional(),
      pageUrl: z.string().trim().max(500).optional(),
      website: z.string().optional(), // hidden field; people never fill it
    })
    .parse(req.body);
  if (b.website) return res.status(201).json({ ok: true });
  res.status(201).json({ message: await postFromUser(req, res, b) });
});
