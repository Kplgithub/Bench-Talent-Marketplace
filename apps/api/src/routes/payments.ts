import { Router, raw, type Request, type Response } from 'express';
import { z } from 'zod';
import { one } from '../lib/db';
import { badRequest, forbidden, notFound, unauthorized } from '../lib/errors';
import { razorpay } from '../services/razorpay';
import { applyRefundWebhook, markOrderFailed, markOrderPaid } from '../services/billing';
import { q } from '../lib/db';

export const paymentsRouter = Router();

/**
 * Called by the browser after Razorpay Checkout succeeds. The signature proves the payment
 * belongs to this order. The webhook below is the second, independent confirmation.
 */
paymentsRouter.post('/verify', async (req, res) => {
  if (!req.user) throw unauthorized();
  const b = z.object({ razorpayOrderId: z.string().min(1), razorpayPaymentId: z.string().min(1), razorpaySignature: z.string().min(1) }).parse(req.body);
  const o = await one('SELECT * FROM orders WHERE razorpay_order_id=$1', [b.razorpayOrderId]);
  if (!o) throw notFound('Order not found.');
  const mine = (o.company_id && o.company_id === req.user.companyId) || (o.client_user_id && o.client_user_id === req.user.id);
  if (!mine) throw forbidden();
  if (!razorpay.verifyPaymentSignature(b.razorpayOrderId, b.razorpayPaymentId, b.razorpaySignature)) throw badRequest('Payment signature did not match. If money was taken, it will be confirmed shortly or refunded.');
  const r = await markOrderPaid(b.razorpayOrderId, b.razorpayPaymentId);
  res.json({ ok: true, alreadyPaid: r.alreadyPaid, orderId: r.orderId });
});

/** Local development only: completes an order when Razorpay keys are not configured. */
paymentsRouter.post('/mock-pay', async (req, res) => {
  if (!razorpay.mock) throw notFound();
  if (!req.user) throw unauthorized();
  const { razorpayOrderId } = z.object({ razorpayOrderId: z.string().min(1) }).parse(req.body);
  const o = await one('SELECT * FROM orders WHERE razorpay_order_id=$1', [razorpayOrderId]);
  if (!o) throw notFound('Order not found.');
  const mine = (o.company_id && o.company_id === req.user.companyId) || (o.client_user_id && o.client_user_id === req.user.id);
  if (!mine) throw forbidden();
  const paymentId = `pay_mock_${Date.now()}`;
  const signature = razorpay.mockSign(razorpayOrderId, paymentId);
  res.json({ razorpayOrderId, razorpayPaymentId: paymentId, razorpaySignature: signature });
});

/**
 * Razorpay webhook. Mounted with a raw body parser so the signature can be checked on the
 * exact bytes Razorpay sent. Each event id is stored, so a redelivered event is a no-op.
 */
export const webhookBodyParser = raw({ type: '*/*', limit: '1mb' });
export async function webhookHandler(req: Request, res: Response) {
  const body = req.body as Buffer;
  if (!razorpay.verifyWebhookSignature(body, req.header('x-razorpay-signature'))) return res.status(400).json({ error: 'Bad signature' });
  const payload = JSON.parse(body.toString('utf8'));
  const eventId = req.header('x-razorpay-event-id') || `${payload.event}:${payload.created_at}:${payload.payload?.payment?.entity?.id ?? payload.payload?.refund?.entity?.id ?? ''}`;
  const inserted = await one(`INSERT INTO webhook_events(id, event, payload) VALUES ($1,$2,$3) ON CONFLICT (id) DO NOTHING RETURNING id`, [eventId, payload.event, JSON.stringify(payload)]);
  if (!inserted) return res.json({ ok: true, duplicate: true });
  try {
    switch (payload.event) {
      case 'payment.captured':
      case 'order.paid': {
        const p = payload.payload?.payment?.entity;
        if (p?.order_id && p?.id) await markOrderPaid(p.order_id, p.id);
        break;
      }
      case 'payment.failed': {
        const p = payload.payload?.payment?.entity;
        if (p?.order_id) await markOrderFailed(p.order_id);
        break;
      }
      case 'refund.processed':
      case 'refund.failed': {
        await applyRefundWebhook(payload.payload?.refund?.entity);
        break;
      }
    }
    await q('UPDATE webhook_events SET processed_at=now() WHERE id=$1', [eventId]);
  } catch (e) {
    console.error('[webhook]', payload.event, e);
    // Leave processed_at empty so the event can be looked at; Razorpay will retry on 5xx.
    return res.status(500).json({ error: 'Processing failed' });
  }
  res.json({ ok: true });
}
