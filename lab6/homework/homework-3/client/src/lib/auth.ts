// Sign-in adapters. Firebase Email/Password in real deploys; "dev:<uid>" tokens only for the
// in-memory E2E API (the server refuses them anywhere else).
import { env, type ClientEnv } from './env';

export interface SessionUser {
  uid: string;
  email: string | null;
}

export interface AuthAdapter {
  readonly kind: 'firebase' | 'dev' | 'none';
  /** Subscribes to sign-in changes; returns an unsubscribe function. */
  onChange(listener: (user: SessionUser | null) => void): () => void;
  signIn(identifier: string, password: string): Promise<void>;
  /** Only Firebase offers it; the dev and unconfigured adapters leave it out. */
  signInWithGoogle?(): Promise<void>;
  signOut(): Promise<void>;
  getToken(): Promise<string | null>;
}

export function createDevAuth(): AuthAdapter {
  let user: SessionUser | null = null;
  const listeners = new Set<(u: SessionUser | null) => void>();
  const notify = () => {
    for (const l of listeners) l(user);
  };
  return {
    kind: 'dev',
    onChange(listener) {
      listeners.add(listener);
      listener(user);
      return () => listeners.delete(listener);
    },
    signIn(identifier) {
      const uid = identifier.trim();
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(uid)) return Promise.reject(new Error('Use letters, numbers, - or _'));
      user = { uid, email: null };
      notify();
      return Promise.resolve();
    },
    signOut() {
      user = null;
      notify();
      return Promise.resolve();
    },
    getToken: () => Promise.resolve(user ? `dev:${user.uid}` : null),
  };
}

export const noAuth: AuthAdapter = {
  kind: 'none',
  onChange(listener) {
    listener(null);
    return () => undefined;
  },
  signIn: () => Promise.reject(new Error('Sign-in is not configured')),
  signOut: () => Promise.resolve(),
  getToken: () => Promise.resolve(null),
};

type FirebaseConfig = { apiKey: string; authDomain: string; projectId: string; appId: string };

function firebaseConfig(e: ClientEnv): FirebaseConfig | null {
  const { VITE_FIREBASE_API_KEY: apiKey, VITE_FIREBASE_AUTH_DOMAIN: authDomain, VITE_FIREBASE_PROJECT_ID: projectId, VITE_FIREBASE_APP_ID: appId } = e;
  return apiKey && authDomain && projectId && appId ? { apiKey, authDomain, projectId, appId } : null;
}

/** Firebase v10+ modular SDK, loaded lazily so it stays out of the first paint. */
export function createFirebaseAuth(config: FirebaseConfig): AuthAdapter {
  const ready = (async () => {
    const [{ initializeApp }, authMod] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
    const app = initializeApp(config);
    return { auth: authMod.getAuth(app), authMod };
  })();
  return {
    kind: 'firebase',
    onChange(listener) {
      let off: (() => void) | undefined;
      let cancelled = false;
      void ready.then(({ auth, authMod }) => {
        if (cancelled) return;
        off = authMod.onIdTokenChanged(auth, (u) => {
          listener(u ? { uid: u.uid, email: u.email } : null);
        });
      });
      return () => {
        cancelled = true;
        off?.();
      };
    },
    async signIn(email, password) {
      const { auth, authMod } = await ready;
      await authMod.signInWithEmailAndPassword(auth, email.trim(), password);
    },
    async signInWithGoogle() {
      const { auth, authMod } = await ready;
      await authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider());
    },
    async signOut() {
      const { auth, authMod } = await ready;
      await authMod.signOut(auth);
    },
    async getToken() {
      const { auth } = await ready;
      return auth.currentUser ? auth.currentUser.getIdToken() : null;
    },
  };
}

export function createAuthAdapter(e: ClientEnv = env): AuthAdapter {
  if (e.VITE_DEV_AUTH) return createDevAuth();
  const config = firebaseConfig(e);
  return config ? createFirebaseAuth(config) : noAuth;
}
