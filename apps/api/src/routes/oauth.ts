import { Router } from 'express';
import crypto from 'node:crypto';
import { config } from '../config';
import { one, q, tx } from '../lib/db';
import { setSessionCookie, signSession } from '../lib/auth';
import { validVisitId } from '../services/site-analytics';
import { sendLater } from '../lib/email';

/**
 * Google and LinkedIn sign-in (OAuth 2.0 authorization code flow, no extra library).
 * Configure GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET and LINKEDIN_CLIENT_ID / LINKEDIN_CLIENT_SECRET.
 * Redirect URI to register with each provider: {API or site origin}/api/auth/oauth/{provider}/callback
 * New users become clients. An existing account with the same email is signed in (any role).
 */
export const oauthRouter = Router();

const providers = {
  google: {
    id: process.env.GOOGLE_CLIENT_ID || '', secret: process.env.GOOGLE_CLIENT_SECRET || '',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token', scope: 'openid email profile',
    async profile(token: string) {
      const r = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000) });
      const j: any = await r.json();
      return { id: String(j.sub ?? ''), email: String(j.email ?? '').toLowerCase(), name: String(j.name ?? j.given_name ?? '').trim(), verified: j.email_verified !== false };
    },
  },
  linkedin: {
    id: process.env.LINKEDIN_CLIENT_ID || '', secret: process.env.LINKEDIN_CLIENT_SECRET || '',
    authUrl: 'https://www.linkedin.com/oauth/v2/authorization', tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken', scope: 'openid profile email',
    async profile(token: string) {
      const r = await fetch('https://api.linkedin.com/v2/userinfo', { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000) });
      const j: any = await r.json();
      return { id: String(j.sub ?? ''), email: String(j.email ?? '').toLowerCase(), name: String(j.name ?? `${j.given_name ?? ''} ${j.family_name ?? ''}`).trim(), verified: j.email_verified !== false };
    },
  },
} as const;

type Provider = keyof typeof providers;

export function oauthAvailability() {
  return { google: !!(providers.google.id && providers.google.secret), linkedin: !!(providers.linkedin.id && providers.linkedin.secret) };
}

function redirectUri(provider: Provider) {
  return `${(process.env.OAUTH_REDIRECT_BASE || config.publicSiteUrl).replace(/\/$/, '')}/api/auth/oauth/${provider}/callback`;
}

function back(res: any, path: string, error?: string) {
  const u = new URL(path, config.publicSiteUrl);
  if (error) u.searchParams.set('error', error);
  res.redirect(u.toString());
}

oauthRouter.get('/:provider/start', async (req, res) => {
  const provider = req.params.provider as Provider;
  const p = providers[provider];
  if (!p) return back(res, '/login', 'unknown_provider');
  if (!p.id || !p.secret) return back(res, '/login', 'oauth_not_configured');
  const role = req.query.role === 'company' ? 'company' : 'client';
  const next = typeof req.query.next === 'string' && req.query.next.startsWith('/') && !req.query.next.startsWith('//') ? req.query.next : null;
  const state = crypto.randomBytes(24).toString('hex');
  const visitId = await validVisitId(req.query.visit);
  await q('INSERT INTO oauth_states(state, provider, role, next_path, visit_id) VALUES ($1,$2,$3,$4,$5)', [state, provider, role, next, visitId]);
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
  const provider = req.params.provider as Provider;
  const p = providers[provider];
  if (!p) return back(res, '/login', 'unknown_provider');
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
      if (st.role === 'company') return back(res, `/signup/company?email=${encodeURIComponent(prof.email)}&name=${encodeURIComponent(prof.name)}`, 'company_needs_details');
      u = await tx(async (c) => {
        const r = await c.query(`INSERT INTO users(email, password_hash, role, name, auth_provider, provider_id, first_visit_id) VALUES ($1,NULL,'client',$2,$3,$4,$5) RETURNING *`, [prof.email, prof.name || prof.email.split('@')[0], provider, prof.id, await validVisitId(st.visit_id)]);
        await c.query('INSERT INTO clients(user_id) VALUES ($1)', [r.rows[0].id]);
        return r.rows[0];
      });
      sendLater('welcome_client', u.email, { name: u.name });
    } else if (!u.auth_provider) {
      await q('UPDATE users SET auth_provider=$2, provider_id=$3 WHERE id=$1', [u.id, provider, prof.id]);
    }
    await q('UPDATE users SET last_login_at=now() WHERE id=$1', [u.id]);
    setSessionCookie(res, signSession(u.id, u.role));
    const fallback = u.role === 'admin' ? '/admin' : u.role === 'company' ? '/company' : '/client';
    return back(res, st.next_path || fallback);
  } catch (e) {
    console.error('[oauth]', provider, e);
    return back(res, '/login', 'oauth_failed');
  }
});
