import { config } from '../config';
import { one, q } from '../lib/db';
import { getSetting } from '../lib/settings';

/**
 * WhatsApp / SMS notifications. Provider adapter: MSG91 (India) when MSG91_AUTH_KEY is set,
 * Twilio when TWILIO_ACCOUNT_SID is set, otherwise "mock" which writes to notification_log only.
 * Admins switch channels on or off in Settings > Notifications.
 */
export interface NotificationSettings {
  whatsappEnabled: boolean;
  smsEnabled: boolean;
  notifyOnChat: boolean;
  notifyOnOffer: boolean;
  notifyOnProposal: boolean;
}
export const DEFAULT_NOTIFICATIONS: NotificationSettings = { whatsappEnabled: true, smsEnabled: false, notifyOnChat: true, notifyOnOffer: true, notifyOnProposal: true };
export const getNotificationSettings = () => getSetting<NotificationSettings>('notifications', DEFAULT_NOTIFICATIONS);

const env = {
  msg91Key: process.env.MSG91_AUTH_KEY || '',
  msg91WhatsappNumber: process.env.MSG91_WHATSAPP_NUMBER || '',
  msg91SmsSender: process.env.MSG91_SMS_SENDER || 'BNCHHR',
  msg91SmsTemplate: process.env.MSG91_SMS_TEMPLATE_ID || '',
  twilioSid: process.env.TWILIO_ACCOUNT_SID || '',
  twilioToken: process.env.TWILIO_AUTH_TOKEN || '',
  twilioWhatsappFrom: process.env.TWILIO_WHATSAPP_FROM || '',
  twilioSmsFrom: process.env.TWILIO_SMS_FROM || '',
};

export const notifyProvider: 'msg91' | 'twilio' | 'mock' = env.msg91Key ? 'msg91' : env.twilioSid ? 'twilio' : 'mock';

function e164(phone: string): string | null {
  const digits = phone.replace(/[^\d+]/g, '');
  if (!digits) return null;
  if (digits.startsWith('+')) return digits;
  if (digits.length === 10) return `+91${digits}`; // Indian mobile without a country code
  return `+${digits}`;
}

async function sendMsg91(channel: 'whatsapp' | 'sms', to: string, body: string) {
  if (channel === 'whatsapp') {
    const res = await fetch('https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/', {
      method: 'POST', headers: { authkey: env.msg91Key, 'content-type': 'application/json' },
      body: JSON.stringify({ integrated_number: env.msg91WhatsappNumber, content_type: 'text', payload: { to: to.replace('+', ''), type: 'text', text: body } }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`MSG91 WhatsApp ${res.status}: ${await res.text()}`);
    return;
  }
  const res = await fetch('https://api.msg91.com/api/v5/flow/', {
    method: 'POST', headers: { authkey: env.msg91Key, 'content-type': 'application/json' },
    body: JSON.stringify({ template_id: env.msg91SmsTemplate, sender: env.msg91SmsSender, recipients: [{ mobiles: to.replace('+', ''), message: body }] }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`MSG91 SMS ${res.status}: ${await res.text()}`);
}

async function sendTwilio(channel: 'whatsapp' | 'sms', to: string, body: string) {
  const from = channel === 'whatsapp' ? `whatsapp:${env.twilioWhatsappFrom}` : env.twilioSmsFrom;
  const dest = channel === 'whatsapp' ? `whatsapp:${to}` : to;
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.twilioSid}/Messages.json`, {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(`${env.twilioSid}:${env.twilioToken}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ From: from, To: dest, Body: body }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Twilio ${res.status}: ${await res.text()}`);
}

export async function sendNotification(kind: string, phone: string | null | undefined, body: string) {
  if (!phone) return;
  const to = e164(phone);
  if (!to) return;
  const s = await getNotificationSettings();
  const channels: ('whatsapp' | 'sms')[] = [];
  if (s.whatsappEnabled) channels.push('whatsapp');
  if (s.smsEnabled) channels.push('sms');
  for (const channel of channels) {
    if (notifyProvider === 'mock') {
      await q('INSERT INTO notification_log(channel, provider, to_phone, kind, body, status) VALUES ($1,$2,$3,$4,$5,$6)', [channel, 'mock', to, kind, body, 'logged']);
      if (!config.isProd) console.log(`[notify:${channel}:logged] to=${to} ${body.slice(0, 80)}`);
      continue;
    }
    try {
      if (notifyProvider === 'msg91') await sendMsg91(channel, to, body);
      else await sendTwilio(channel, to, body);
      await q('INSERT INTO notification_log(channel, provider, to_phone, kind, body, status) VALUES ($1,$2,$3,$4,$5,$6)', [channel, notifyProvider, to, kind, body, 'sent']);
    } catch (e: any) {
      await q('INSERT INTO notification_log(channel, provider, to_phone, kind, body, status, error) VALUES ($1,$2,$3,$4,$5,$6,$7)', [channel, notifyProvider, to, kind, body, 'failed', String(e?.message ?? e).slice(0, 500)]);
    }
  }
}

/** Fire-and-forget: notification failures never break the user's action. */
export function notifyLater(kind: string, phone: string | null | undefined, body: string) {
  sendNotification(kind, phone, body).catch((e) => console.error('[notify]', kind, e));
}

export async function phoneOfUser(userId: string): Promise<string | null> {
  const u = await one('SELECT phone FROM users WHERE id=$1', [userId]);
  return u?.phone ?? null;
}

export async function phoneOfCompany(companyId: string): Promise<string | null> {
  const c = await one('SELECT phone FROM companies WHERE id=$1', [companyId]);
  return c?.phone ?? null;
}
