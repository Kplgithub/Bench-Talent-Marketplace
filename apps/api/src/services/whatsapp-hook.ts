import { config } from '../config';

/**
 * WhatsApp hook for alerts. No WhatsApp provider is connected yet, and this file does not
 * talk to any provider directly. When WHATSAPP_HOOK_URL is set, each alert is POSTed there as
 * JSON { event, to: { email, phone, userId }, text, site }, so any provider (or a small bridge
 * service) can be plugged in later without changing the code that raises alerts.
 * Without WHATSAPP_HOOK_URL nothing is sent. Failures never break the action that raised the alert.
 */
export interface HookRecipient { email?: string | null; phone?: string | null; userId?: string | null }

const hookUrl = process.env.WHATSAPP_HOOK_URL || '';
const hookSecret = process.env.WHATSAPP_HOOK_SECRET || '';

export const whatsappHookEnabled = () => !!hookUrl;

export function whatsappHook(event: string, to: HookRecipient, text: string) {
  if (!hookUrl) return;
  fetch(hookUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(hookSecret ? { authorization: `Bearer ${hookSecret}` } : {}) },
    body: JSON.stringify({ event, to: { email: to.email ?? null, phone: to.phone ?? null, userId: to.userId ?? null }, text, site: config.publicSiteUrl }),
    signal: AbortSignal.timeout(10000),
  }).catch((e) => console.error('[whatsapp-hook]', event, e?.message ?? e));
}
