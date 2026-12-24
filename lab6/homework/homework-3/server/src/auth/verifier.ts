// Bearer token verification. Firebase Admin verifies real ID tokens; the dev verifier
// exists only for the in-memory E2E server and is refused at startup elsewhere (see env.ts).
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface VerifiedToken {
  uid: string;
  name?: string | undefined;
  email?: string | undefined;
  /** Firebase custom claim `admin: true`. */
  admin?: boolean | undefined;
}

export interface TokenVerifier {
  readonly mode: 'firebase' | 'dev';
  verify(token: string): Promise<VerifiedToken>;
}

export function createFirebaseVerifier(projectId: string): TokenVerifier {
  // verifyIdToken only needs the project id: it checks the signature against Google's public keys.
  const app = getApps()[0] ?? initializeApp({ projectId });
  const auth = getAuth(app);
  return {
    mode: 'firebase',
    async verify(token) {
      const decoded = await auth.verifyIdToken(token);
      const claims = decoded as { name?: unknown; email?: unknown; admin?: unknown };
      return {
        uid: decoded.uid,
        name: typeof claims.name === 'string' ? claims.name : undefined,
        email: typeof claims.email === 'string' ? claims.email : undefined,
        admin: claims.admin === true,
      };
    },
  };
}

const DEV_TOKEN = /^dev:([A-Za-z0-9_-]{1,64})$/;

/** Accepts "dev:<uid>" tokens. Never wired up unless DATA_STORE=memory and NODE_ENV!=production. */
export function createDevVerifier(): TokenVerifier {
  return {
    mode: 'dev',
    verify(token) {
      const match = DEV_TOKEN.exec(token);
      if (!match?.[1]) return Promise.reject(new Error('Not a dev token'));
      return Promise.resolve({ uid: match[1], name: `Fan ${match[1]}` });
    },
  };
}
