// Sentry RUM (contract slide 32): errors + browser tracing, and Core Web Vitals (LCP, INP, CLS)
// sent as measurements. Off when VITE_SENTRY_DSN is empty, so local dev, CI and Playwright send nothing.
import * as Sentry from '@sentry/react';
import { onCLS, onINP, onLCP, type Metric } from 'web-vitals';
import { env } from './env';

/** Good thresholds from web.dev: LCP < 2.5 s, INP < 200 ms, CLS < 0.1. */
export const WEB_VITAL_BUDGET = { LCP: 2500, INP: 200, CLS: 0.1 } as const;

let started = false;

export function initObservability(): boolean {
  if (started || !env.VITE_SENTRY_DSN) return false;
  Sentry.init({
    dsn: env.VITE_SENTRY_DSN,
    environment: env.VITE_SENTRY_ENVIRONMENT,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: env.VITE_SENTRY_TRACES_SAMPLE_RATE,
    // Propagate sentry-trace/baggage to our API only (the server allows these headers in CORS).
    tracePropagationTargets: ['localhost', new URL(env.VITE_API_BASE_URL).origin],
  });
  started = true;
  return true;
}

export function trackCoreWebVitals(metric: Pick<Metric, 'name' | 'value'> & Partial<Pick<Metric, 'rating'>>): void {
  // CLS has no unit; LCP and INP are milliseconds.
  const unit = metric.name === 'CLS' ? '' : 'millisecond';
  Sentry.setMeasurement(metric.name, metric.value, unit);
  if (metric.rating) Sentry.setTag(`web_vital.${metric.name.toLowerCase()}`, metric.rating);
  // A poor vital during a matchday traffic spike becomes a searchable Sentry event.
  if (metric.rating === 'poor') {
    Sentry.captureMessage(`Poor ${metric.name}: ${Math.round(metric.value * 1000) / 1000}`, 'warning');
  }
}

// web-vitals is already part of Sentry's bundle, so a static import costs nothing extra.
export function reportWebVitals(report: typeof trackCoreWebVitals = trackCoreWebVitals): void {
  onLCP(report);
  onINP(report);
  onCLS(report);
}

export { Sentry };
