import * as Sentry from '@sentry/react';
import { onCLS, onINP, onLCP, type Metric } from 'web-vitals';
import { env } from '../env';

/**
 * Sentry + Core Web Vitals (slide 32). Chỉ bật khi có VITE_SENTRY_DSN: không có DSN thì không gửi gì ra ngoài.
 * (Sentry v11 đã bỏ tuỳ chọn sendDefaultPii; mặc định SDK không gửi dữ liệu cá nhân.)
 */
export function initObservability() {
  if (!env.VITE_SENTRY_DSN) return;
  Sentry.init({
    dsn: env.VITE_SENTRY_DSN,
    environment: env.MODE,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: 0.2,
  });
  const report = (m: Metric) => Sentry.setMeasurement(m.name, m.value, m.name === 'CLS' ? '' : 'millisecond');
  onLCP(report);
  onINP(report);
  onCLS(report);
}
