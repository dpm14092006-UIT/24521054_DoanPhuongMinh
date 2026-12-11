import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

// Firebase Admin SDK (modular). Khoá lấy từ biến môi trường, KHÔNG commit file JSON.
// FIREBASE_PRIVATE_KEY trong .env có dạng "-----BEGIN PRIVATE KEY-----\n...": đổi \n thành xuống dòng thật
if (!getApps().length) {
  initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
  });
}

export const adminAuth = getAuth();
