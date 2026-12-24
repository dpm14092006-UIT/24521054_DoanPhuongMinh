import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createDevVerifier, createFirebaseVerifier } from '../src/auth/verifier.js';
import { bootstrap, createPublisher } from '../src/bootstrap.js';
import { loadEnv } from '../src/config/env.js';

describe('bootstrap (memory mode)', () => {
  it('boots a seeded in-memory API with dev tokens', async () => {
    const env = loadEnv({ DATA_STORE: 'memory', SEED_DEMO: 'true', AUTH_MODE: 'dev', ADMIN_UIDS: 'coach', NODE_ENV: 'test' });
    const runtime = await bootstrap(env);
    const res = await request(runtime.app).get('/api/v1/tracker').expect(200);
    expect(res.body).toMatchObject({ position: 9, losingStreak: 4 });
    const me = await request(runtime.app).get('/api/v1/me').set('Authorization', 'Bearer dev:coach').expect(200);
    expect(me.body.user.isAdmin).toBe(true);
    const health = await request(runtime.app).get('/healthz');
    expect(health.body).toEqual({ ok: true, realtime: 'polling', auth: 'dev' });
    await runtime.close();
  });
});

describe('verifiers', () => {
  it('dev verifier accepts only dev:<uid>', async () => {
    const v = createDevVerifier();
    await expect(v.verify('dev:fan_1')).resolves.toMatchObject({ uid: 'fan_1' });
    await expect(v.verify('dev:')).rejects.toThrow();
    await expect(v.verify('eyJhbGciOi.fake.jwt')).rejects.toThrow();
  });

  it('Firebase verifier rejects a malformed token without any network call', async () => {
    const v = createFirebaseVerifier('demo-lab06-hw3');
    await expect(v.verify('not-a-jwt')).rejects.toThrow();
  });
});

describe('createPublisher', () => {
  it('is a no-op without Pusher keys and Pusher-backed with them', () => {
    const base = { DATA_STORE: 'memory', AUTH_MODE: 'dev' };
    expect(createPublisher(loadEnv(base)).enabled).toBe(false);
    expect(createPublisher(loadEnv({ ...base, PUSHER_APP_ID: '1', PUSHER_KEY: 'k', PUSHER_SECRET: 's' })).enabled).toBe(true);
  });
});
