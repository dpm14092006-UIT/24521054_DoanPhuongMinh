import * as Sentry from '@sentry/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@sentry/react', () => ({
  init: vi.fn(),
  browserTracingIntegration: vi.fn(() => ({ name: 'BrowserTracing' })),
  setMeasurement: vi.fn(),
  setTag: vi.fn(),
  captureMessage: vi.fn(),
}));

describe('observability', () => {
  it('stays off without a DSN', async () => {
    const { initObservability } = await import('./observability');
    expect(initObservability()).toBe(false);
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('records LCP/INP in milliseconds and CLS without a unit', async () => {
    const { trackCoreWebVitals } = await import('./observability');
    trackCoreWebVitals({ name: 'LCP', value: 1800, rating: 'good' });
    trackCoreWebVitals({ name: 'CLS', value: 0.02, rating: 'good' });
    expect(Sentry.setMeasurement).toHaveBeenCalledWith('LCP', 1800, 'millisecond');
    expect(Sentry.setMeasurement).toHaveBeenCalledWith('CLS', 0.02, '');
    expect(Sentry.setTag).toHaveBeenCalledWith('web_vital.lcp', 'good');
    expect(Sentry.captureMessage).not.toHaveBeenCalled();
  });

  it('raises a warning event for a poor vital', async () => {
    const { trackCoreWebVitals } = await import('./observability');
    trackCoreWebVitals({ name: 'INP', value: 640, rating: 'poor' });
    expect(Sentry.captureMessage).toHaveBeenCalledWith('Poor INP: 640', 'warning');
  });
});
