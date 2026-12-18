import nodemailer, { Transporter } from 'nodemailer';
import { config } from '../config';
import { one, q } from './db';
import { getSiteSettings } from '../services/content';
import { DEFAULT_EMAIL_TEMPLATES } from '../services/content-defaults';

let transporter: Transporter | null = null;
/** SMTP_URL works for any SMTP server, including Amazon SES SMTP endpoints. */
function getTransport(): Transporter | null {
  if (!transporter && config.mail.smtpUrl) transporter = nodemailer.createTransport(config.mail.smtpUrl);
  return transporter;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export function fill(template: string, vars: Record<string, string | number | undefined>): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (vars[k] ?? '').toString());
}

function layout(siteName: string, bodyText: string): string {
  const paragraphs = escapeHtml(bodyText)
    .split(/\n{2,}/)
    .map((p) =>
      `<p style="margin:0 0 16px;line-height:1.6">${p
        .replace(/\n/g, '<br>')
        .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#B0643A">$1</a>')}</p>`,
    )
    .join('');
  return `<!doctype html><html><body style="margin:0;background:#F7F3EC;font-family:Arial,Helvetica,sans-serif;color:#1B2436">
  <div style="max-width:560px;margin:0 auto;padding:32px 24px">
    <div style="font-family:Georgia,serif;font-size:22px;color:#14213D;margin-bottom:24px">${escapeHtml(siteName)}</div>
    <div style="background:#fff;border:1px solid #E6DED0;border-radius:10px;padding:28px">${paragraphs}</div>
    <p style="font-size:12px;color:#6B7280;margin-top:20px">You are receiving this email because you have an account on ${escapeHtml(siteName)}.</p>
  </div></body></html>`;
}

/**
 * Sends a templated email. Templates are editable by admins. When no mail transport is
 * configured (local development) the email is written to email_log with status "logged".
 */
export type Attachment = { filename: string; content: Buffer; contentType?: string };

export async function sendTemplate(templateKey: string, to: string, vars: Record<string, string | number | undefined>, attachments?: Attachment[]) {
  // Falls back to the built-in text when the template is new and the seed has not run yet.
  const tpl = (await one<{ subject: string; body: string }>('SELECT subject, body FROM email_templates WHERE key = $1', [templateKey])) ?? DEFAULT_EMAIL_TEMPLATES.find((t) => t.key === templateKey);
  if (!tpl) throw new Error(`Email template ${templateKey} missing`);
  const site = await getSiteSettings();
  const allVars = { siteName: site.siteName, siteUrl: config.publicSiteUrl, ...vars };
  const subject = fill(tpl.subject, allVars);
  const text = fill(tpl.body, allVars);
  return sendRaw(to, subject, text, templateKey, site.siteName, attachments);
}

export async function sendRaw(to: string, subject: string, text: string, templateKey: string | null, siteName: string, attachments?: Attachment[]) {
  const t = getTransport();
  const files = attachments?.length ? attachments.map((a) => a.filename) : null;
  if (!t) {
    await q('INSERT INTO email_log(to_email, template_key, subject, body_text, status, attachments) VALUES ($1,$2,$3,$4,$5,$6)', [to, templateKey, subject, text, 'logged', files]);
    if (!config.isProd) console.log(`[email:logged] to=${to} subject="${subject}"`);
    return;
  }
  try {
    await t.sendMail({ from: config.mail.from, to, subject, text, html: layout(siteName, text), attachments });
    await q('INSERT INTO email_log(to_email, template_key, subject, body_text, status, attachments) VALUES ($1,$2,$3,$4,$5,$6)', [to, templateKey, subject, text, 'sent', files]);
  } catch (e: any) {
    await q('INSERT INTO email_log(to_email, template_key, subject, body_text, status, error) VALUES ($1,$2,$3,$4,$5,$6)', [to, templateKey, subject, text, 'failed', String(e?.message ?? e)]);
  }
}

/** Fire-and-forget helper for request handlers: email failures never break the user's action. */
export function sendLater(templateKey: string, to: string, vars: Record<string, string | number | undefined>, attachments?: Attachment[] | Promise<Attachment[] | undefined>) {
  Promise.resolve(attachments)
    .then((a) => sendTemplate(templateKey, to, vars, a)).catch((e) => console.error('[email]', templateKey, e));
}
