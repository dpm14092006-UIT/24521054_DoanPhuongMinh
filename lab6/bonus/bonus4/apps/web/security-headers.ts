// Bonus 4: header bảo mật cho trang web (khi chạy `npm run preview` hoặc khi deploy).
// CSP chỉ mở đúng những dịch vụ app đang dùng: Firebase Auth, Cloudinary, Pusher, Sentry.
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

export interface WebEnv {
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_PUSHER_CLUSTER?: string;
  VITE_SENTRY_DSN?: string;
  VITE_API_ORIGIN?: string; // chỉ cần khi API nằm ở tên miền khác trang web
}

function sentryHost(dsn?: string): string[] {
  try {
    if (dsn) return [`https://${new URL(dsn).host}`];
  } catch {
    // DSN sai định dạng thì dùng danh sách chung bên dưới
  }
  return ['https://*.ingest.sentry.io', 'https://*.ingest.us.sentry.io', 'https://*.ingest.de.sentry.io'];
}

export function buildWebCsp(env: WebEnv): string {
  const authDomain = env.VITE_FIREBASE_AUTH_DOMAIN || '*.firebaseapp.com';
  const cluster = env.VITE_PUSHER_CLUSTER || 'ap1';
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", 'https://apis.google.com', 'https://www.gstatic.com'],
    'style-src': ["'self'"],
    'img-src': ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com', 'https://*.googleusercontent.com'],
    'font-src': ["'self'"],
    'connect-src': [
      "'self'",
      'https://api.cloudinary.com',
      'https://identitytoolkit.googleapis.com',
      'https://securetoken.googleapis.com',
      'https://www.googleapis.com',
      'https://firebaseinstallations.googleapis.com',
      `wss://ws-${cluster}.pusher.com`,
      `https://sockjs-${cluster}.pusher.com`,
      ...sentryHost(env.VITE_SENTRY_DSN),
      ...(env.VITE_API_ORIGIN ? [env.VITE_API_ORIGIN] : []),
    ],
    'frame-src': [`https://${authDomain}`, 'https://apis.google.com'],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}

export function webSecurityHeaders(env: WebEnv): Record<string, string> {
  return {
    'Content-Security-Policy': buildWebCsp(env),
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    // same-origin sẽ làm hỏng cửa sổ đăng nhập Google (signInWithPopup), nên dùng bản allow-popups.
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
}

export function previewSecurityHeaders(mode = 'production'): Record<string, string> {
  const dir = fileURLToPath(new URL('.', import.meta.url));
  return webSecurityHeaders(loadEnv(mode, dir) as WebEnv);
}
