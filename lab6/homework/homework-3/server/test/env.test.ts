import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

const base = { MONGODB_URI: 'mongodb+srv://u:p@cluster/lab06_hw3', FIREBASE_PROJECT_ID: 'demo-project' };

describe('loadEnv', () => {
  it('applies defaults', () => {
    const env = loadEnv(base);
    expect(env).toMatchObject({ PORT: 5003, TRACKED_TEAM: 'Man Dan FC', DATA_STORE: 'mongo', AUTH_MODE: 'firebase', REACTION_TTL_HOURS: 48 });
    expect(env.CLIENT_ORIGIN).toEqual([]);
  });

  it('splits comma lists', () => {
    const env = loadEnv({ ...base, CLIENT_ORIGIN: 'http://localhost:5173, https://x.vercel.app', ADMIN_UIDS: 'a,b' });
    expect(env.CLIENT_ORIGIN).toEqual(['http://localhost:5173', 'https://x.vercel.app']);
    expect(env.ADMIN_UIDS).toEqual(['a', 'b']);
  });

  it('requires MONGODB_URI for the mongo store and a Firebase project for firebase auth', () => {
    expect(() => loadEnv({ FIREBASE_PROJECT_ID: 'p' })).toThrow(/MONGODB_URI/);
    expect(() => loadEnv({ MONGODB_URI: 'mongodb://x' })).toThrow(/FIREBASE_PROJECT_ID/);
  });

  it('allows dev tokens only for the in-memory store outside production', () => {
    expect(loadEnv({ DATA_STORE: 'memory', AUTH_MODE: 'dev' }).AUTH_MODE).toBe('dev');
    expect(() => loadEnv({ ...base, AUTH_MODE: 'dev' })).toThrow(/AUTH_MODE/);
    expect(() => loadEnv({ DATA_STORE: 'memory', AUTH_MODE: 'dev', NODE_ENV: 'production' })).toThrow(/AUTH_MODE/);
  });

  it('rejects a half-configured Pusher app', () => {
    expect(() => loadEnv({ ...base, PUSHER_KEY: 'k' })).toThrow(/PUSHER/);
    expect(loadEnv({ ...base, PUSHER_APP_ID: '1', PUSHER_KEY: 'k', PUSHER_SECRET: 's' }).PUSHER_KEY).toBe('k');
  });

  it('rejects SEED_DEMO with MongoDB and a bad port', () => {
    expect(() => loadEnv({ ...base, SEED_DEMO: 'true' })).toThrow(/SEED_DEMO/);
    expect(() => loadEnv({ ...base, PORT: '70000' })).toThrow(/PORT/);
  });
});
