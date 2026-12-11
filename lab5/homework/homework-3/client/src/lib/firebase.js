import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

// Firebase v10+ Modular SDK: chỉ import đúng hàm cần dùng (tree-shaking)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Thiếu cấu hình thì tắt đăng nhập thay vì làm sập cả app
export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey);
if (!isFirebaseConfigured) console.warn('Thiếu VITE_FIREBASE_* trong client/.env: tắt đăng nhập');

const app = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const googleProvider = new GoogleAuthProvider();
