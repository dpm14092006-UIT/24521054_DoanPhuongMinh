import { vi } from 'vitest';
import { createApp } from '../app.js';
import { createCloudinaryStorage } from '../lib/cloudinaryStorage.js';
import type { AppDeps, AuthUser, MediaStorage } from '../ports.js';
import { createMemoryPosts, createMemoryStories } from '../repositories/memory.js';

export const CLOUD = { cloudName: 'demo-cloud', apiKey: '123456789012345', apiSecret: 'test-secret-not-real-123' };

export const USERS: Record<string, AuthUser> = {
  'token-alice': { uid: 'uid-alice', displayName: 'alice' },
  'token-bob': { uid: 'uid-bob', displayName: 'bob' },
};

// Stand-in for Firebase Admin verifyIdToken: known test tokens pass, anything else throws.
export const fakeVerifier = vi.fn(async (token: string) => {
  const user = USERS[token];
  if (!user) throw new Error('auth/argument-error');
  return user;
});

export const ownedUrl = (uid: string, folder: 'posts' | 'stories' = 'posts', ext = 'jpg') =>
  `https://res.cloudinary.com/${CLOUD.cloudName}/image/upload/v1734600000/lab6-hw1/${uid}/${folder}/0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8.${ext}`;

export function buildTestApp(overrides: Partial<AppDeps> = {}) {
  let nowMs = Date.parse('2026-12-19T09:00:00.000Z');
  const clock = () => new Date(nowMs);
  const posts = createMemoryPosts(() => {
    nowMs += 1000; // every write is one second later, so "newest first" is deterministic
    return new Date(nowMs);
  });
  const stories = createMemoryStories(clock);
  const real = createCloudinaryStorage(CLOUD);
  const media: MediaStorage = {
    sign: real.sign,
    isOwnedUrl: real.isOwnedUrl,
    uploadBuffer: vi.fn(async () => ownedUrl('uid-alice')),
  };
  const realtime = { publish: vi.fn(async () => undefined) };
  const deps: AppDeps = {
    allowedOrigins: ['http://localhost:5173'],
    verifyToken: fakeVerifier,
    posts,
    stories,
    media,
    realtime,
    now: clock,
    ...overrides,
  };
  return {
    app: createApp(deps),
    posts,
    realtime,
    media,
    advance: (ms: number) => {
      nowMs += ms;
    },
  };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

// Minimal valid image headers for magic-byte tests.
export const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
export const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46]);
export const WEBP_BYTES = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);
