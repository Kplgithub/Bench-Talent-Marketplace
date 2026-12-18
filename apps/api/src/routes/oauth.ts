import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { checkWorkEmail } from '@benchhire/shared';
import { config } from '../config';
import { one, q } from '../lib/db';
import { setSessionCookie, signSession } from '../lib/auth';

/**
 * Google and LinkedIn sign-in (OAuth 2.0 authorization code flow, no extra library).
 * Configure GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET and LINKEDIN_CLIENT_ID / LINKEDIN_CLIENT_SECRET.
 * Redirect URI to register with each provider: {API or site origin}/api/auth/oauth/{provider}/callback
 * An existing client or company account with the same (verified) email is signed in.
 * A new person is sent to the client or company sign-up form with the email filled in and locked:
 * they add their company name there and the account is created without a password.
 * Personal addresses (Gmail and the like) are refused, the same as the normal sign-up forms.
 * Admins never sign in this way.
 */
export const oauthRouter = Router();

const providers = {
  google: {
    get id() { return process.env.GOOGLE_CLIENT_ID || ''; }, get secret() { return process.env.GOOGLE_CLIENT_SECRET || ''; },
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token', scope: 'openid email profile',
    async profile(token: string) {
      const r = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000) });
      const j: any = await r.json();
      return { id: String(j.sub ?? ''), email: String(j.email ?? '').toLowerCase(), name: String(j.name ?? j.given_name ?? '').trim(), verified: j.email_verified !== false };
    },
  },
  linkedin: {
    get id() { return process.env.LINKEDIN_CLIENT_ID || ''; }, get secret() { return process.env.LINKEDIN_CLIENT_SECRET || ''; },
    authUrl: 'https://www.linkedin.com/oauth/v2/authorization', tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken', scope: 'openid profile email',
    async profile(token: string) {
      const r = await fetch('https://api.linkedin.com/v2/userinfo', { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000) });
      const j: any = await r.json();
      return { id: String(j.sub ?? ''), email: String(j.email ?? '').toLowerCase(), name: String(j.name ?? `${j.given_name ?? ''} ${j.family_name ?? ''}`).trim(), verified: j.email_verified !== false };
    },
  },
};

type Provider = keyof typeof providers;
const isProvider = (p: string): p is Provider => p === 'google' || p === 'linkedin';

/** Short-lived, signed record of a verified social account that has no account here yet. */
const SOCIAL_COOKIE = 'bh_social';
export interface SocialPending { provider: Provider; providerId: string; email: string; name: string }

function setSocialPending(res: Response, p: SocialPending) {
  const token = jwt.sign({ ...p, kind: 'social' }, config.jwtSecret, { expiresIn: '30m' });
  res.cookie(SOCIAL_COOKIE, token, { httpOnly: true, secure: config.cookieSecure, sameSite: 'lax', path: '/api/auth', maxAge: 30 * 60 * 1000 });
}

export function readSocialPending(req: Request): SocialPending | null {
  const raw = req.cookies?.[SOCIAL_COOKIE];
  if (!raw) return null;
  try {
    const t = jwt.verify(raw, config.jwtSecret) as any;
    if (t.kind !== 'social' || !isProvider(t.provider) || !t.email || !t.providerId) return null;
    return { provider: t.provider, providerId: String(t.providerId), email: String(t.email), name: String(t.name ?? '') };
  } catch { return null; }
}

export function clearSocialPending(res: Response) {
  res.clearCookie(SOCIAL_COOKIE, { path: '/api/auth' });
}

export function oauthAvailability() {
  return { google: !!(providers.google.id && providers.google.secret), linkedin: !!(providers.linkedin.id && providers.linkedin.secret) };
}

function redirectUri(provider: Provider) {
  return `${(process.env.OAUTH_REDIRECT_BASE || config.publicSiteUrl).replace(/\/$/, '')}/api/auth/oauth/${provider}/callback`;
}

function back(res: Response, path: string, error?: string) {
  const u = new URL(path, config.publicSiteUrl);
  if (error) u.searchParams.set('error', error);
  res.redirect(u.toString());
}

oauthRouter.get('/:provider/start', async (req, res) => {
  const provider = req.params.provider;
  if (!isProvider(provider)) return back(res, '/login', 'unknown_provider');
  const p = providers[provider];
  if (!p.id || !p.secret) return back(res, '/login', 'oauth_not_configured');
  // 'any' = started from the login page: a new person picks client or company afterwards.
  const role = req.query.role === 'company' ? 'company' : req.query.role === 'client' ? 'client' : 'any';
  const next = typeof req.query.next === 'string' && req.query.next.startsWith('/') && !req.query.next.startsWith('//') ? req.query.next : null;
  const state = crypto.randomBytes(24).toString('hex');
  await q('INSERT INTO oauth_states(state, provider, role, next_path) VALUES ($1,$2,$3,$4)', [state, provider, role, next]);
  await q(`DELETE FROM oauth_states WHERE created_at < now() - interval '20 minutes'`);
  const u = new URL(p.authUrl);
  u.searchParams.set('client_id', p.id);
  u.searchParams.set('redirect_uri', redirectUri(provider));
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('scope', p.scope);
  u.searchParams.set('state', state);
  if (provider === 'google') { u.searchParams.set('access_type', 'online'); u.searchParams.set('prompt', 'select_account'); }
  res.redirect(u.toString());
});

oauthRouter.get('/:provider/callback', async (req, res) => {
  const provider = req.params.provider;
  if (!isProvider(provider)) return back(res, '/login', 'unknown_provider');
  const p = providers[provider];
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const st = await one(`DELETE FROM oauth_states WHERE state=$1 AND provider=$2 AND created_at > now() - interval '20 minutes' RETURNING *`, [state, provider]);
  if (!st || !code) return back(res, '/login', 'oauth_state');
  try {
    const tr = await fetch(p.tokenUrl, {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(provider), client_id: p.id, client_secret: p.secret }),
      signal: AbortSignal.timeout(10000),
    });
    const tj: any = await tr.json();
    if (!tr.ok || !tj.access_token) throw new Error(tj.error_description || tj.error || 'token exchange failed');
    const prof = await p.profile(tj.access_token);
    if (!prof.email || !prof.verified) return back(res, '/login', 'oauth_no_email');
    let u = await one(`SELECT u.*, c.id AS company_id FROM users u LEFT JOIN company_members cm ON cm.user_id=u.id LEFT JOIN companies c ON c.id=cm.company_id WHERE u.email=$1 OR (u.auth_provider=$2 AND u.provider_id=$3)`, [prof.email, provider, prof.id]);
    if (u && u.status !== 'active') return back(res, '/login', 'suspended');
    if (u && u.role === 'admin') return back(res, '/login', 'oauth_failed');
    if (!u) {
      const signupPath = st.role === 'company' ? '/signup/company' : st.role === 'client' ? '/signup/client' : '/signup';
      const withNext = (path: string) => (st.next_path ? `${path}?next=${encodeURIComponent(st.next_path)}` : path);
      // Same rule as the sign-up forms: official work email only.
      if (!checkWorkEmail(prof.email).ok) return back(res, withNext(signupPath), 'oauth_personal_email');
      setSocialPending(res, { provider, providerId: prof.id, email: prof.email, name: prof.name });
      return back(res, withNext(signupPath));
    } else if (!u.auth_provider) {
      await q('UPDATE users SET auth_provider=$2, provider_id=$3 WHERE id=$1', [u.id, provider, prof.id]);
    }
    await q('UPDATE users SET last_login_at=now() WHERE id=$1', [u.id]);
    setSessionCookie(res, signSession(u.id, u.role));
    clearSocialPending(res);
    const fallback = u.role === 'company' ? '/company' : '/client';
    return back(res, st.next_path || fallback);
  } catch (e) {
    console.error('[oauth]', provider, e);
    return back(res, '/login', 'oauth_failed');
  }
});
