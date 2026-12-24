import { describe, expect, it } from 'vitest';
import { parseClientEnv } from './env';

describe('client env', () => {
  it('applies defaults and strips a trailing slash from the API URL', () => {
    const e = parseClientEnv({ VITE_API_BASE_URL: 'https://api.example.com/' });
    expect(e.VITE_API_BASE_URL).toBe('https://api.example.com');
    expect(e.VITE_POLL_MS).toBe(15_000);
    expect(e.VITE_DEV_AUTH).toBe(false);
    expect(e.VITE_SENTRY_DSN).toBeUndefined();
  });

  it('treats blank optional values as unset', () => {
    expect(parseClientEnv({ VITE_PUSHER_KEY: '  ', VITE_SENTRY_DSN: '' }).VITE_PUSHER_KEY).toBeUndefined();
  });

  it('rejects a bad URL, sample rate or poll interval', () => {
    expect(() => parseClientEnv({ VITE_API_BASE_URL: 'not a url' })).toThrow();
    expect(() => parseClientEnv({ VITE_SENTRY_TRACES_SAMPLE_RATE: '2' })).toThrow();
    expect(() => parseClientEnv({ VITE_POLL_MS: '10' })).toThrow();
  });
});
