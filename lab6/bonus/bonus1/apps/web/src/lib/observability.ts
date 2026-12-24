import * as Sentry from '@sentry/react';
import { type Metric, onCLS, onINP, onLCP } from 'web-vitals';

export function trackCoreWebVitals(metric: Pick<Metric, 'name' | 'value'>) {
  Sentry.setMeasurement(metric.name, metric.value, metric.name === 'CLS' ? '' : 'millisecond');
}

export function initObservability() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;
  Sentry.init({
    dsn,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: 1.0, // demo lớp học; production nên giảm còn 0.1
    tracePropagationTargets: ['localhost', /^\/api\//],
  });
  onLCP(trackCoreWebVitals);
  onINP(trackCoreWebVitals);
  onCLS(trackCoreWebVitals);
}
