import type { RequestHandler } from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface AuthUser {
  uid: string;
  name: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

export const verifyFirebaseToken: RequestHandler = async (req, res, next) => {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) {
    res.status(401).json({ error: 'Missing Bearer token' });
    return;
  }
  try {
    if (getApps().length === 0) initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });
    const decoded = await getAuth().verifyIdToken(token);
    req.user = { uid: decoded.uid, name: String(decoded.name ?? 'Sinh viên UIT') };
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }
  next();
};
