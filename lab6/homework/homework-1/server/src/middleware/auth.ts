import type { Request, RequestHandler } from 'express';
import type { AuthUser, TokenVerifier } from '../ports.js';

const BEARER = /^Bearer\s+([A-Za-z0-9._-]+)$/;

// Every mutation needs "Authorization: Bearer <Firebase ID token>". Missing, malformed, expired or
// revoked tokens are rejected with 401 before any handler runs.
export function requireAuth(verify: TokenVerifier): RequestHandler {
  return async (req, res, next) => {
    const match = BEARER.exec(req.headers.authorization ?? '');
    if (!match?.[1]) {
      res.status(401).json({ error: 'Missing bearer token' });
      return;
    }
    try {
      req.user = await verify(match[1]);
    } catch {
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }
    next();
  };
}

// Public reads may send a token to get viewer fields (verifiedByMe). No header = anonymous;
// a header that fails verification is still a 401, never a silent downgrade.
export function optionalAuth(verify: TokenVerifier): RequestHandler {
  const strict = requireAuth(verify);
  return (req, res, next) => {
    if (!req.headers.authorization) {
      next();
      return;
    }
    return strict(req, res, next);
  };
}

export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new Error('requireAuth must run before this handler');
  return req.user;
}
