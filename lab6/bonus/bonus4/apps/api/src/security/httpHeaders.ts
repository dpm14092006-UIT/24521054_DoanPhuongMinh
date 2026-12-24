// Bonus 4: header bảo mật cho API Express 5 (CSP, HSTS preload, nosniff) và CORS chỉ cho origin trong danh sách.
import cors from 'cors';
import type { RequestHandler } from 'express';
import helmet from 'helmet';

export const DEFAULT_ORIGINS = ['http://localhost:5173', 'http://localhost:4173'];

// WEB_ORIGINS=https://lab6.vercel.app,http://localhost:5173  (cách nhau bằng dấu phẩy, không có / ở cuối)
export function parseOrigins(raw = process.env.WEB_ORIGINS ?? process.env.WEB_ORIGIN): string[] {
  const list = (raw ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return list.length > 0 ? list : DEFAULT_ORIGINS;
}

export function securityHeaders(): RequestHandler {
  return helmet({
    // API chỉ trả JSON và chữ, nên CSP chặn hết: không script, không style, không bị nhúng vào iframe.
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    // 2 năm, áp cho cả subdomain, đủ điều kiện nộp vào danh sách preload của trình duyệt.
    strictTransportSecurity: { maxAge: 63072000, includeSubDomains: true, preload: true },
    xContentTypeOptions: true, // X-Content-Type-Options: nosniff
    xFrameOptions: { action: 'deny' },
    referrerPolicy: { policy: 'no-referrer' },
    crossOriginResourcePolicy: { policy: 'same-site' },
  });
}

export function corsAllowlist(origins: string[] = parseOrigins()): RequestHandler {
  const allowed = new Set(origins);
  return cors({
    origin(origin, callback) {
      // Không có Origin: curl, Postman, server gọi server. Trình duyệt luôn gửi Origin khi gọi khác nguồn.
      if (!origin || allowed.has(origin)) return callback(null, true);
      callback(Object.assign(new Error(`Origin ${origin} không được phép`), { status: 403 }));
    },
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['X-AI-Mode'],
    maxAge: 600,
  });
}
