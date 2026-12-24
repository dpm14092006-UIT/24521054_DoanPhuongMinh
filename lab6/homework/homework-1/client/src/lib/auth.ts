// Auth surface used by the UI. Production: Firebase v10+ modular SDK (see firebaseAuth.ts).
export interface AuthUserView {
  uid: string;
  displayName: string;
}

export interface AuthService {
  subscribe(listener: (user: AuthUserView | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  /** Only the Firebase service offers it. */
  signInWithGoogle?(): Promise<void>;
  signOut(): Promise<void>;
  getIdToken(): Promise<string | null>;
}

export const signedOutAuth: AuthService = {
  subscribe: (listener) => {
    listener(null);
    return () => undefined;
  },
  signIn: async () => {
    throw new Error('Sign-in is not configured: add the VITE_FIREBASE_* values to .env.local.');
  },
  signOut: async () => undefined,
  getIdToken: async () => null,
};
