import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { z } from 'zod';

export interface AuthUser {
  uid: string;
  name: string;
}
/** Hàm xác thực ID token. Production dùng Firebase Admin; test và chạy thử dùng bản giả. */
export type TokenVerifier = (idToken: string) => Promise<AuthUser>;

const BearerHeader = z.string().regex(/^Bearer [A-Za-z0-9._:%-]{10,4096}$/);

/** Guard cho mọi route ghi dữ liệu: thiếu, sai định dạng hay token hỏng đều trả 401. */
export function requireAuth(verify: TokenVerifier): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    const header = BearerHeader.safeParse(req.headers.authorization);
    if (!header.success) {
      res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'Thiếu Bearer token' });
      return;
    }
    try {
      res.locals.user = await verify(header.data.slice(7));
      next();
    } catch {
      res.status(401).set('WWW-Authenticate', 'Bearer error="invalid_token"').json({ error: 'Token không hợp lệ hoặc đã hết hạn' });
    }
  };
}

export function currentUser(res: Response): AuthUser {
  const parsed = z.object({ uid: z.string().min(1), name: z.string() }).safeParse(res.locals.user);
  if (!parsed.success) throw new Error('requireAuth chưa chạy trước route này');
  return parsed.data;
}

/** Firebase Admin SDK (v12+) — chỉ khởi tạo khi AUTH_MODE=firebase. */
export async function firebaseVerifier(cfg: { projectId: string; clientEmail?: string | undefined; privateKey?: string | undefined }): Promise<TokenVerifier> {
  const { initializeApp, cert, getApps } = await import('firebase-admin/app');
  const { getAuth } = await import('firebase-admin/auth');
  // Chữ ký ID token kiểm được chỉ với projectId (khoá công khai của Google). Kiểm token bị thu hồi
  // thì cần service account, nên chỉ bật khi có.
  const { projectId, clientEmail, privateKey } = cfg;
  const credential = clientEmail && privateKey ? cert({ projectId, clientEmail, privateKey: privateKey.replace(/\\n/g, '\n') }) : undefined;
  const app = getApps()[0] ?? initializeApp(credential ? { projectId, credential } : { projectId });
  return async (token) => {
    const decoded = await getAuth(app).verifyIdToken(token, credential !== undefined);
    return { uid: decoded.uid, name: decoded.name ?? decoded.email ?? 'Người dùng' };
  };
}

/**
 * Bản giả CHỈ để chạy thử trên máy không có tài khoản Firebase.
 * Token dạng `stub:<uid>:<tên>`; mọi chuỗi khác đều bị từ chối như token hỏng.
 */
export const stubVerifier: TokenVerifier = async (token) => {
  const m = /^stub:([a-z0-9-]{3,40}):(.{1,200})$/i.exec(token);
  if (!m?.[1] || !m[2]) throw new Error('invalid stub token');
  return { uid: m[1], name: decodeURIComponent(m[2]) };
};
