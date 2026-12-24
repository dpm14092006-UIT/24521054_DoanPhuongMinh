// Firebase Bearer guard: every mutating route goes through requireAuth, admin routes also
// through requireAdmin. Missing token → 401 with WWW-Authenticate; non-admin → 403.
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { TokenVerifier } from '../auth/verifier.js';
import { ForbiddenError, UnauthorizedError } from '../domain/errors.js';

export interface AuthUser {
  uid: string;
  name: string;
  isAdmin: boolean;
}

declare module 'express-serve-static-core' {
  interface Locals {
    user?: AuthUser;
  }
}

export function displayName(name?: string, email?: string): string {
  const raw = name?.trim() || email?.split('@')[0]?.trim() || 'Fan';
  return raw.slice(0, 40);
}

export function requireAuth(verifier: TokenVerifier, adminUids: readonly string[]): RequestHandler {
  const admins = new Set(adminUids);
  return async (req: Request, res: Response, next: NextFunction) => {
    const header = req.get('authorization') ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      res.set('WWW-Authenticate', 'Bearer');
      throw new UnauthorizedError();
    }
    let decoded;
    try {
      decoded = await verifier.verify(token);
    } catch {
      res.set('WWW-Authenticate', 'Bearer error="invalid_token"');
      throw new UnauthorizedError();
    }
    res.locals.user = {
      uid: decoded.uid,
      name: displayName(decoded.name, decoded.email),
      isAdmin: decoded.admin === true || admins.has(decoded.uid),
    };
    next();
  };
}

export const requireAdmin: RequestHandler = (_req, res, next) => {
  if (!res.locals.user?.isAdmin) throw new ForbiddenError();
  next();
};

export function currentUser(res: Response): AuthUser {
  const user = res.locals.user;
  if (!user) throw new UnauthorizedError();
  return user;
}
