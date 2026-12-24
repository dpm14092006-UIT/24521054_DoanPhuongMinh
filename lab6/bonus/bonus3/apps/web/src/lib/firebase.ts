import { initializeApp } from 'firebase/app';
import { type Auth, GoogleAuthProvider, getAuth, signInWithPopup, signOut } from 'firebase/auth';

const env = import.meta.env;

// Chưa điền .env thì trang vẫn mở được, chỉ là chưa đăng nhập được.
export const auth: Auth | null = env.VITE_FIREBASE_API_KEY
  ? getAuth(
      initializeApp({
        apiKey: env.VITE_FIREBASE_API_KEY,
        authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: env.VITE_FIREBASE_PROJECT_ID,
        appId: env.VITE_FIREBASE_APP_ID,
      }),
    )
  : null;

export async function login() {
  if (!auth) throw new Error('Chưa cấu hình Firebase trong apps/web/.env');
  await signInWithPopup(auth, new GoogleAuthProvider());
}

export async function logout() {
  if (auth) await signOut(auth);
}
