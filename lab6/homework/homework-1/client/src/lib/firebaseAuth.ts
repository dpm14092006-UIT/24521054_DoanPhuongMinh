import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth';
import type { AuthService } from './auth';
import type { ClientEnv } from './env';

// Firebase v10+ modular API only (no firebase/compat, no namespaced firebase.auth()).
export function createFirebaseAuth(env: ClientEnv): AuthService {
  const app = initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  });
  const auth = getAuth(app);
  return {
    subscribe: (listener) =>
      onAuthStateChanged(auth, (user) =>
        listener(user ? { uid: user.uid, displayName: user.displayName || user.email?.split('@')[0] || 'user' } : null),
      ),
    signIn: async (email, password) => {
      await signInWithEmailAndPassword(auth, email, password);
    },
    signInWithGoogle: async () => {
      await signInWithPopup(auth, new GoogleAuthProvider());
    },
    signOut: () => signOut(auth),
    // getIdToken() refreshes an expired token automatically.
    getIdToken: async () => (auth.currentUser ? auth.currentUser.getIdToken() : null),
  };
}
