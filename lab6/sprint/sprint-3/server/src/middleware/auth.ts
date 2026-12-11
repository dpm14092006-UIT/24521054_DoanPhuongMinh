import type { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

// firebase-admin bản mới chỉ có API modular (không còn default `admin.auth()`)
if (!getApps().length) initializeApp();

export interface AuthedRequest extends Request {
  user?: DecodedIdToken;
}

export async function verifyFirebaseToken(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = await getAuth().verifyIdToken(header.slice(7));
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}
