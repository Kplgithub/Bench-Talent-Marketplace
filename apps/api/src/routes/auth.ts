import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { slugify } from '@benchhire/shared';
import { one, q, tx } from '../lib/db';
import { badRequest, unauthorized } from '../lib/errors';
import { checkPassword, clearSessionCookie, hashPassword, setSessionCookie, signSession } from '../lib/auth';
import { sendLater } from '../lib/email';
import { config } from '../config';
import { recomputeCompany } from '../services/company';

import { oauthAvailability } from './oauth';

export const authRouter = Router();

/** Which social sign-in buttons to show. */
authRouter.get('/providers', (_req, res) => res.json(oauthAvailability()));

/** Language preference, stored on the account when logged in and always in a cookie. */
authRouter.post('/lang', async (req, res) => {
  const { lang } = z.object({ lang: z.enum(['en', 'hi']) }).parse(req.body);
  if (req.user) await q('UPDATE users SET lang=$2 WHERE id=$1', [req.user.id, lang]);
  res.cookie('bh_lang', lang, { path: '/', maxAge: 365 * 24 * 3600 * 1000, sameSite: 'lax', secure: config.isProd });
  res.json({ ok: true });
});

const password = z.string().min(8, 'Use at least 8 characters').max(128);
const phone = z.string().trim().min(8).max(20);

const clientSignup = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().max(200),
  phone,
  password,
  companyName: z.string().trim().max(150).optional().or(z.literal('')),
});

const companySignup = z.object({
  companyName: z.string().trim().min(2).max(150),
  contactPerson: z.string().trim().min(2).max(100),
  email: z.email().max(200),
  phone,
  password,
});

function sessionPayload(u: { id: string; role: any; name: string; email: string; permissions?: string[]; companyId?: string | null; companyStatus?: string | null }) {
  return { id: u.id, role: u.role, name: u.name, email: u.email, permissions: u.permissions ?? [], companyId: u.companyId ?? null, companyStatus: u.companyStatus ?? null };
}

authRouter.post('/signup/client', async (req, res) => {
  const b = clientSignup.parse(req.body);
  const exists = await one('SELECT id FROM users WHERE email=$1', [b.email]);
  if (exists) throw badRequest('An account with this email already exists. Try logging in.', 'email_taken');
  const u = await tx(async (c) => {
    const r = await c.query(
      `INSERT INTO users(email, password_hash, role, name, phone) VALUES ($1,$2,'client',$3,$4) RETURNING id, role, name, email`,
      [b.email, await hashPassword(b.password), b.name, b.phone],
    );
    await c.query('INSERT INTO clients(user_id, company_name) VALUES ($1,$2)', [r.rows[0].id, b.companyName || null]);
    return r.rows[0];
  });
  setSessionCookie(res, signSession(u.id, 'client'));
  sendLater('welcome_client', u.email, { name: u.name });
  res.status(201).json({ user: sessionPayload(u) });
});

authRouter.post('/signup/company', async (req, res) => {
  const b = companySignup.parse(req.body);
  const exists = await one('SELECT id FROM users WHERE email=$1', [b.email]);
  if (exists) throw badRequest('An account with this email already exists. Try logging in.', 'email_taken');
  const result = await tx(async (c) => {
    const r = await c.query(
      `INSERT INTO users(email, password_hash, role, name, phone) VALUES ($1,$2,'company',$3,$4) RETURNING id, role, name, email`,
      [b.email, await hashPassword(b.password), b.contactPerson, b.phone],
    );
    const u = r.rows[0];
    let slug = slugify(b.companyName) || 'company';
    const taken = await c.query('SELECT 1 FROM companies WHERE slug=$1', [slug]);
    if (taken.rowCount) slug = `${slug}-${crypto.randomInt(100, 999)}`;
    const co = await c.query(
      `INSERT INTO companies(owner_user_id, name, slug, contact_person, work_email, phone) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, status`,
      [u.id, b.companyName, slug, b.contactPerson, b.email, b.phone],
    );
    await c.query(`INSERT INTO company_members(company_id, user_id, member_role) VALUES ($1,$2,'owner')`, [co.rows[0].id, u.id]);
    return { u, co: co.rows[0] };
  });
  await recomputeCompany(result.co.id);
  setSessionCookie(res, signSession(result.u.id, 'company'));
  sendLater('welcome_company', result.u.email, { name: result.u.name, companyName: b.companyName });
  res.status(201).json({ user: sessionPayload({ ...result.u, companyId: result.co.id, companyStatus: result.co.status }) });
});

authRouter.post('/login', async (req, res) => {
  const b = z.object({ email: z.email(), password: z.string().min(1) }).parse(req.body);
  const u = await one(
    `SELECT u.*, c.id AS company_id, c.status AS company_status FROM users u LEFT JOIN company_members cm ON cm.user_id=u.id LEFT JOIN companies c ON c.id=cm.company_id WHERE u.email=$1`,
    [b.email],
  );
  if (u && !u.password_hash) throw unauthorized(`This account signs in with ${u.auth_provider === 'linkedin' ? 'LinkedIn' : 'Google'}. Use that button, or set a password with "Forgot your password?".`);
  if (!u || !(await checkPassword(b.password, u.password_hash))) throw unauthorized('Email or password is incorrect.');
  if (u.status !== 'active') throw unauthorized('This account has been suspended. Contact support for help.');
  await q('UPDATE users SET last_login_at=now() WHERE id=$1', [u.id]);
  setSessionCookie(res, signSession(u.id, u.role));
  res.json({ user: sessionPayload({ ...u, companyId: u.company_id, companyStatus: u.company_status }) });
});

authRouter.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get('/me', (req, res) => {
  res.json({ user: req.user ? sessionPayload(req.user) : null });
});

authRouter.post('/forgot-password', async (req, res) => {
  const { email } = z.object({ email: z.email() }).parse(req.body);
  const u = await one('SELECT id, name, email FROM users WHERE email=$1', [email]);
  if (u) {
    const token = crypto.randomBytes(32).toString('hex');
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    await q(`UPDATE users SET reset_token_hash=$2, reset_expires_at=now() + interval '1 hour' WHERE id=$1`, [u.id, hash]);
    sendLater('password_reset', u.email, { name: u.name, resetUrl: `${config.publicSiteUrl}/reset-password?token=${token}` });
  }
  // Always the same answer, so the form cannot be used to check which emails exist.
  res.json({ ok: true });
});

authRouter.post('/reset-password', async (req, res) => {
  const b = z.object({ token: z.string().min(10), password }).parse(req.body);
  const hash = crypto.createHash('sha256').update(b.token).digest('hex');
  const u = await one('SELECT id FROM users WHERE reset_token_hash=$1 AND reset_expires_at > now()', [hash]);
  if (!u) throw badRequest('This reset link is invalid or has expired. Ask for a new one.');
  await q('UPDATE users SET password_hash=$2, reset_token_hash=NULL, reset_expires_at=NULL WHERE id=$1', [u.id, await hashPassword(b.password)]);
  res.json({ ok: true });
});

authRouter.post('/change-password', async (req, res) => {
  if (!req.user) throw unauthorized();
  const b = z.object({ currentPassword: z.string().min(1), newPassword: password }).parse(req.body);
  const u = await one('SELECT password_hash FROM users WHERE id=$1', [req.user.id]);
  if (!u || !u.password_hash || !(await checkPassword(b.currentPassword, u.password_hash))) throw badRequest('Current password is incorrect.');
  await q('UPDATE users SET password_hash=$2 WHERE id=$1', [req.user.id, await hashPassword(b.newPassword)]);
  res.json({ ok: true });
});
