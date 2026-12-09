'use client';

import { post } from '@/lib/client';

interface Order { id: string; razorpayOrderId: string; amountPaise: number; currency: string }
interface Checkout { keyId: string; mock: boolean; name?: string; email?: string; contact?: string }

declare global {
  interface Window { Razorpay?: any }
}

function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load the payment window. Check your connection and try again.'));
    document.body.appendChild(s);
  });
}

/**
 * Opens Razorpay Checkout for an order created by the API, then verifies the payment with the
 * API (signature check). In mock mode (no Razorpay keys configured) the payment is completed locally.
 */
export async function startCheckout(order: Order, checkout: Checkout, description: string): Promise<void> {
  if (checkout.mock) {
    // Development only: no gateway configured, so the API signs a test payment for this order.
    const sig = await post('/api/payments/mock-pay', { razorpayOrderId: order.razorpayOrderId });
    await post('/api/payments/verify', sig);
    return;
  }
  await loadScript();
  await new Promise<void>((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: checkout.keyId,
      amount: order.amountPaise,
      currency: order.currency,
      order_id: order.razorpayOrderId,
      name: document.title.split('|').pop()?.trim() || 'Checkout',
      description,
      prefill: { name: checkout.name, email: checkout.email, contact: checkout.contact },
      theme: { color: '#141416' },
      modal: { ondismiss: () => reject(new Error('Payment window closed before completing the payment.')) },
      handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        try {
          await post('/api/payments/verify', { razorpayOrderId: resp.razorpay_order_id, razorpayPaymentId: resp.razorpay_payment_id, razorpaySignature: resp.razorpay_signature });
          resolve();
        } catch (e) { reject(e); }
      },
    });
    rzp.on('payment.failed', (r: any) => reject(new Error(r?.error?.description || 'Payment failed.')));
    rzp.open();
  });
}
