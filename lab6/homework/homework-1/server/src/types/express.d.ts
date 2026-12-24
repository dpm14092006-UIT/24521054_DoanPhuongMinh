import type { AuthUser } from '../ports.js';

declare global {
  namespace Express {
    interface Request {
      // Set by requireAuth/optionalAuth after the Firebase ID token was verified.
      user?: AuthUser;
    }
  }
}

export {};
