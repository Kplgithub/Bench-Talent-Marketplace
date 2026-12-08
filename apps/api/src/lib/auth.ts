import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import type { AdminPermission, Role } from '@benchhire/shared';
import { config } from '../config';
import { one } from './db';
import { forbidden, unauthorized } from './errors';

export interface SessionUser {
  id: string;
  role: Role;
  name: string;
  email: string;
  permissions: string[];
  companyId?: string | null;
  companyStatus?: string | null;
  companyRole?: 'owner' | 'member' | null;
  lang?: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: SessionUser;
    }
  }
}

const SESSION_DAYS = 7;

export function signSession(userId: string, role: Role): string {
  return jwt.sign({ sub: userId, role }, config.jwtSecret, { expiresIn: `${SESSION_DAYS}d` });
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie(config.cookieName, token, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: 'lax',
    domain: config.cookieDomain,
    path: '/',
    maxAge: SESSION_DAYS * 24 * 3600 * 1000,
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(config.cookieName, { path: '/', domain: config.cookieDomain });
}

export const hashPassword = (p: string) => bcrypt.hash(p, 11);
export const checkPassword = (p: string, h: string) => bcrypt.compare(p, h);

export async function loadUser(userId: string): Promise<SessionUser | null> {
  const u = await one(
    `SELECT u.id, u.role, u.name, u.email, u.permissions, u.status, u.lang, c.id AS company_id, c.status AS company_status, cm.member_role
       FROM users u LEFT JOIN company_members cm ON cm.user_id = u.id LEFT JOIN companies c ON c.id = cm.company_id
      WHERE u.id = $1`,
    [userId],
  );
  if (!u || u.status !== 'active') return null;
  return {
    id: u.id, role: u.role, name: u.name, email: u.email, permissions: u.permissions ?? [],
    companyId: u.company_id, companyStatus: u.company_status, companyRole: u.member_role ?? null, lang: u.lang ?? 'en',
  };
}

export function readToken(raw: string | undefined): { sub: string; role: Role } | null {
  if (!raw) return null;
  try {
    return jwt.verify(raw, config.jwtSecret) as any;
  } catch {
    return null;
  }
}

/** Attaches req.user when a valid session cookie is present. Never rejects. */
export async function sessionMiddleware(req: Request, _res: Response, next: NextFunction) {
  const t = readToken(req.cookies?.[config.cookieName]);
  if (t) req.user = (await loadUser(t.sub)) ?? undefined;
  next();
}

export function requireAuth(req: Request) {
  if (!req.user) throw unauthorized();
  return req.user;
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    next();
  };
}

export function requireAdmin(perm?: AdminPermission) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (req.user.role !== 'admin') return next(forbidden());
    if (perm && !req.user.permissions.includes('*') && !req.user.permissions.includes(perm)) {
      return next(forbidden('Your admin account does not have this permission.'));
    }
    next();
  };
}

export function companyIdOf(req: Request): string {
  const u = requireAuth(req);
  if (u.role !== 'company' || !u.companyId) throw forbidden();
  return u.companyId;
}
