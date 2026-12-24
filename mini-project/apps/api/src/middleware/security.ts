import cors from 'cors';
import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';

export function securityHeaders(): RequestHandler {
  return helmet({
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    strictTransportSecurity: { maxAge: 31536000, includeSubDomains: true, preload: true },
  });
}

export function corsAllowlist(origins: string[]): RequestHandler {
  return cors({
    origin: (origin, cb) => cb(null, !origin || origins.includes(origin)),
    allowedHeaders: ['Authorization', 'Content-Type'],
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  });
}

/**
 * Zero RAM media: API chỉ nhận JSON nhỏ. Mọi request ghi có body multipart/octet-stream/ảnh
 * bị chặn 415 trước khi đọc body, nên file không bao giờ nằm trong RAM của server.
 */
export const jsonOnly: RequestHandler = (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  // Body chunked không có Content-Length nên phải xét cả Transfer-Encoding.
  const hasBody = req.headers['transfer-encoding'] !== undefined || Number(req.headers['content-length'] ?? 0) > 0;
  if (hasBody && !req.is('application/json')) {
    res.status(415).json({ error: 'API chỉ nhận JSON. Ảnh/video phải tải thẳng lên Cloudinary bằng chữ ký.' });
    return;
  }
  next();
};

/** Giới hạn 20 lần xin chữ ký mỗi phút cho mỗi IP (slide 37: bảo vệ /media/sign). */
export const signLimiter = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false });
