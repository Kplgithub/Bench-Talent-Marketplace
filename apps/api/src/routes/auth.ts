import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { checkCompanyEmail, checkWorkEmail, slugify } from '@benchhire/shared';
import { one, q, tx } from '../lib/db';
import { badRequest, unauthorized } from '../lib/errors';
import { checkPassword, clearSessionCookie, hashPassword, setAdminCookie, setSessionCookie, signSession } from '../lib/auth';
import { sendLater } from '../lib/email';
import { config } from '../config';
import { recomputeCompany } from '../services/company';
import { validVisitId } from '../services/site-analytics';

import { clearSocialPending, oauthAvailability, readSocialPending } from './oauth';

export const authRouter = Router();

/** Which social sign-in buttons to show. */
authRouter.get('/providers', (_req, res) => res.json(oauthAvailability()));

/** A Google or LinkedIn account that came back verified but has no account here yet. */
authRouter.get('/social', (req, res) => {
  const p = readSocialPending(req);
  res.json({ pending: p ? { provider: p.provider, email: p.email, name: p.name } : null });
});
authRouter.delete('/social', (_req, res) => {
  clearSocialPending(res);
  res.json({ ok: true });
});

/**
 * Sign-up with a social account: the email comes from the verified Google/LinkedIn account
 * (whatever the form sent), and no password is needed.
 */
function socialSignup(req: any, body: Record<string, unknown>) {
  const p = readSocialPending(req);
  if (!p) return null;
  return { pending: p, body: { ...body, email: p.email, password: undefined } };
}

const password = z.string().min(8, 'Use at least 8 characters').max(128);

const clientSignup = z.object({
  name: z.string().trim().min(2).max(100),
  companyName: z.string().trim().min(2, 'Enter your company name').max(150),
  email: z.string().trim().max(200),
  password: password.optional(),
  visitId: z.string().max(40).optional().nullable(),
}).superRefine((b, ctx) => {
  const r = checkCompanyEmail(b.email, b.companyName);
  if (!r.ok) ctx.addIssue({ code: 'custom', path: ['email'], message: r.message });
});

const companySignup = z.object({
  companyName: z.string().trim().min(2, 'Enter your company name').max(150),
  contactPerson: z.string().trim().min(2).max(100),
  email: z.string().trim().max(200),
  password: password.optional(),
  visitId: z.string().max(40).optional().nullable(),
}).superRefine((b, ctx) => {
  const r = checkCompanyEmail(b.email, b.companyName);
  if (!r.ok) ctx.addIssue({ code: 'custom', path: ['email'], message: r.message });
});

function sessionPayload(u: { id: string; role: any; name: string; email: string; permissions?: string[]; companyId?: string | null; companyStatus?: string | null }) {
  return { id: u.id, role: u.role, name: u.name, email: u.email, permissions: u.permissions ?? [], companyId: u.companyId ?? null, companyStatus: u.companyStatus ?? null };
}

authRouter.post('/signup/client', async (req, res) => {
  const social = socialSignup(req, req.body ?? {});
  const b = clientSignup.parse(social ? social.body : req.body);
  if (!social && !b.password) throw badRequest('Enter a password.');
  const exists = await one('SELECT id FROM users WHERE email=$1', [b.email.toLowerCase()]);
  if (exists) throw badRequest('An account with this email already exists. Try logging in.', 'email_taken');
  const visitId = await validVisitId(b.visitId);
  const u = await tx(async (c) => {
    const r = await c.query(
      `INSERT INTO users(email, password_hash, role, name, auth_provider, provider_id, first_visit_id) VALUES ($1,$2,'client',$3,$4,$5,$6) RETURNING id, role, name, email`,
      [b.email.toLowerCase(), b.password ? await hashPassword(b.password) : null, b.name, social?.pending.provider ?? null, social?.pending.providerId ?? null, visitId],
    );
    await c.query('INSERT INTO clients(user_id, company_name) VALUES ($1,$2)', [r.rows[0].id, b.companyName]);
    return r.rows[0];
  });
  if (social) clearSocialPending(res);
  setSessionCookie(res, signSession(u.id, 'client'));
  sendLater('welcome_client', u.email, { name: u.name });
  res.status(201).json({ user: sessionPayload(u) });
});

authRouter.post('/signup/company', async (req, res) => {
  const social = socialSignup(req, req.body ?? {});
  const b = companySignup.parse(social ? social.body : req.body);
  if (!social && !b.password) throw badRequest('Enter a password.');
  const exists = await one('SELECT id FROM users WHERE email=$1', [b.email.toLowerCase()]);
  if (exists) throw badRequest('An account with this email already exists. Try logging in.', 'email_taken');
  const visitId = await validVisitId(b.visitId);
  const result = await tx(async (c) => {
    const r = await c.query(
      `INSERT INTO users(email, password_hash, role, name, auth_provider, provider_id, first_visit_id) VALUES ($1,$2,'company',$3,$4,$5,$6) RETURNING id, role, name, email`,
      [b.email.toLowerCase(), b.password ? await hashPassword(b.password) : null, b.contactPerson, social?.pending.provider ?? null, social?.pending.providerId ?? null, visitId],
    );
    const u = r.rows[0];
    let slug = slugify(b.companyName) || 'company';
    const taken = await c.query('SELECT 1 FROM companies WHERE slug=$1', [slug]);
    if (taken.rowCount) slug = `${slug}-${crypto.randomInt(100, 999)}`;
    const co = await c.query(
      `INSERT INTO companies(owner_user_id, name, slug, contact_person, work_email) VALUES ($1,$2,$3,$4,$5) RETURNING id, status`,
      [u.id, b.companyName, slug, b.contactPerson, b.email.toLowerCase()],
    );
    await c.query(`INSERT INTO company_members(company_id, user_id, member_role) VALUES ($1,$2,'owner')`, [co.rows[0].id, u.id]);
    return { u, co: co.rows[0] };
  });
  await recomputeCompany(result.co.id);
  if (social) clearSocialPending(res);
  setSessionCookie(res, signSession(result.u.id, 'company'));
  sendLater('welcome_company', result.u.email, { name: result.u.name, companyName: b.companyName });
  res.status(201).json({ user: sessionPayload({ ...result.u, companyId: result.co.id, companyStatus: result.co.status }) });
});

authRouter.post('/login', async (req, res) => {
  const b = z.object({ email: z.string().trim().min(3).max(200), password: z.string().min(1) }).parse(req.body);
  const u = await one(
    `SELECT u.*, c.id AS company_id, c.status AS company_status FROM users u LEFT JOIN company_members cm ON cm.user_id=u.id LEFT JOIN companies c ON c.id=cm.company_id WHERE u.email=$1`,
    [b.email],
  );
  if (u && !u.password_hash) throw unauthorized(`This account signs in with ${u.auth_provider === 'linkedin' ? 'LinkedIn' : 'Google'}. Use that button, or set a password with "Forgot your password?".`);
  // Admins sign in only on the admin address; here they get the same answer as a wrong password.
  if (!u || u.role === 'admin' || !(await checkPassword(b.password, u.password_hash))) throw unauthorized('Email or password is incorrect.');
  if (u.status !== 'active') throw unauthorized('This account has been suspended. Contact support for help.');
  await q('UPDATE users SET last_login_at=now() WHERE id=$1', [u.id]);
  setSessionCookie(res, signSession(u.id, u.role));
  res.json({ user: sessionPayload({ ...u, companyId: u.company_id, companyStatus: u.company_status }) });
});

/** Admin sign-in, used only by the admin address. Sets the admin-only cookie. */
authRouter.post('/admin-login', async (req, res) => {
  const b = z.object({ email: z.string().trim().min(3).max(200), password: z.string().min(1) }).parse(req.body);
  const u = await one(`SELECT * FROM users WHERE email=$1 AND role='admin'`, [b.email]);
  if (!u || !u.password_hash || !(await checkPassword(b.password, u.password_hash))) throw unauthorized('Email or password is incorrect.');
  if (u.status !== 'active') throw unauthorized('This account has been suspended.');
  await q('UPDATE users SET last_login_at=now() WHERE id=$1', [u.id]);
  setAdminCookie(res, signSession(u.id, u.role));
  res.json({ user: sessionPayload(u) });
});

authRouter.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get('/me', (req, res) => {
  res.json({ user: req.user ? sessionPayload(req.user) : null });
});

authRouter.post('/forgot-password', async (req, res) => {
  const { email } = z.object({ email: z.string().trim().min(3).max(200) }).parse(req.body);
  const shape = checkWorkEmail(email);
  if (!shape.ok && shape.code === 'format') throw badRequest(shape.message);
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
