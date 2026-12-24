import { describe, expect, it, vi } from 'vitest';
import { createAuthAdapter, createDevAuth, noAuth } from './auth';
import { parseClientEnv } from './env';

describe('auth adapters', () => {
  it('dev auth signs in, issues dev tokens and signs out', async () => {
    const auth = createDevAuth();
    const listener = vi.fn();
    auth.onChange(listener);
    expect(listener).toHaveBeenLastCalledWith(null);
    await auth.signIn('coach', '');
    expect(listener).toHaveBeenLastCalledWith({ uid: 'coach', email: null });
    await expect(auth.getToken()).resolves.toBe('dev:coach');
    await auth.signOut();
    await expect(auth.getToken()).resolves.toBeNull();
    await expect(auth.signIn('bad id!', '')).rejects.toThrow();
  });

  it('picks the adapter from the environment', () => {
    expect(createAuthAdapter(parseClientEnv({ VITE_DEV_AUTH: 'true' })).kind).toBe('dev');
    expect(createAuthAdapter(parseClientEnv({}))).toBe(noAuth);
    const firebase = createAuthAdapter(
      parseClientEnv({ VITE_FIREBASE_API_KEY: 'k', VITE_FIREBASE_AUTH_DOMAIN: 'd', VITE_FIREBASE_PROJECT_ID: 'p', VITE_FIREBASE_APP_ID: 'a' }),
    );
    expect(firebase.kind).toBe('firebase');
  });

  it('noAuth is read-only', async () => {
    await expect(noAuth.signIn('a', 'b')).rejects.toThrow(/not configured/);
    await expect(noAuth.getToken()).resolves.toBeNull();
  });
});
