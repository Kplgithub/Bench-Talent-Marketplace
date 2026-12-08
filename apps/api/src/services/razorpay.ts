import crypto from 'node:crypto';
import { config, paymentsMockMode } from '../config';

/**
 * Thin Razorpay REST client (Orders, Payments, Refunds). When keys are not configured the
 * client runs in mock mode so the whole flow can be tested locally without a gateway.
 */
const BASE = 'https://api.razorpay.com/v1';

async function rp<T>(method: string, path: string, body?: unknown): Promise<T> {
  const auth = Buffer.from(`${config.razorpay.keyId}:${config.razorpay.keySecret}`).toString('base64');
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { authorization: `Basic ${auth}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error?.description || `Razorpay ${method} ${path} failed (${res.status})`);
  return json as T;
}

export const razorpay = {
  mock: paymentsMockMode,
  keyId: config.razorpay.keyId,

  async createOrder(amountPaise: number, receipt: string, notes: Record<string, string>) {
    if (paymentsMockMode) return { id: `order_mock_${crypto.randomBytes(8).toString('hex')}`, amount: amountPaise, currency: 'INR' };
    return rp<{ id: string; amount: number; currency: string }>('POST', '/orders', {
      amount: amountPaise, currency: 'INR', receipt, notes, payment_capture: 1,
    });
  },

  /** Checkout handler signature: HMAC_SHA256(order_id|payment_id, key_secret). */
  verifyPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
    const secret = paymentsMockMode ? 'mock_secret' : config.razorpay.keySecret;
    const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
    return safeEqual(expected, signature);
  },

  /** Webhook signature: HMAC_SHA256(raw body, webhook secret). */
  verifyWebhookSignature(rawBody: Buffer, signature: string | undefined): boolean {
    if (!signature || !config.razorpay.webhookSecret) return false;
    const expected = crypto.createHmac('sha256', config.razorpay.webhookSecret).update(rawBody).digest('hex');
    return safeEqual(expected, signature);
  },

  mockSign(orderId: string, paymentId: string) {
    return crypto.createHmac('sha256', 'mock_secret').update(`${orderId}|${paymentId}`).digest('hex');
  },

  async listRefunds(paymentId: string) {
    if (paymentsMockMode) return [] as { id: string; amount: number; status: string; notes: Record<string, string> }[];
    const r = await rp<{ items: { id: string; amount: number; status: string; notes: Record<string, string> }[] }>(
      'GET', `/payments/${paymentId}/refunds?count=100`,
    );
    return r.items;
  },

  async refund(paymentId: string, amountPaise: number, notes: Record<string, string>, receipt: string) {
    if (paymentsMockMode) return { id: `rfnd_mock_${crypto.randomBytes(8).toString('hex')}`, status: 'processed' };
    return rp<{ id: string; status: string }>('POST', `/payments/${paymentId}/refund`, {
      amount: amountPaise, speed: 'normal', notes, receipt,
    });
  },
};

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}
