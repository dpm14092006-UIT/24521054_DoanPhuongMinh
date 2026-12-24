import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { TokenVerifier } from '../ports.js';

// Modular firebase-admin (v10+ style). applicationDefault() reads GOOGLE_APPLICATION_CREDENTIALS.
export function createFirebaseVerifier(): TokenVerifier {
  const app = getApps()[0] ?? initializeApp({ credential: applicationDefault() });
  const auth = getAuth(app);
  return async (idToken) => {
    // checkRevoked=true: a signed-out or disabled user is rejected even before the token expires.
    const decoded = await auth.verifyIdToken(idToken, true);
    const name = typeof decoded['name'] === 'string' && decoded['name'].trim() ? decoded['name'].trim() : undefined;
    return { uid: decoded.uid, displayName: (name ?? decoded.email?.split('@')[0] ?? 'anonymous').slice(0, 60) };
  };
}
