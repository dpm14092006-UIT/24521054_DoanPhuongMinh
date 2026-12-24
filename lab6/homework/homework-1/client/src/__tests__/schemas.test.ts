import { describe, expect, it } from 'vitest';
import { readClientEnv, hasFirebase } from '../lib/env';
import { checkUploadFile } from '../lib/uploadGuard';
import { PostSchema } from '../types/post';
import { MAX_UPLOAD_BYTES, SignedUploadSchema } from '../types/upload';
import { SIGNED, makePost } from './testUtils';

const file = (size: number, type: string) => {
  const f = new File(['x'], 'evidence', { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

describe('Zod boundaries', () => {
  it('PostSchema accepts a server post and rejects malformed payloads', () => {
    expect(PostSchema.safeParse(makePost()).success).toBe(true);
    expect(PostSchema.safeParse({ ...makePost(), mediaUrl: 'not a url' }).success).toBe(false);
    expect(PostSchema.safeParse({ ...makePost(), createdAt: 'yesterday' }).success).toBe(false);
    expect(PostSchema.safeParse({ ...makePost(), _id: '' }).success).toBe(false);
    expect(PostSchema.safeParse({ _id: 'x' }).success).toBe(false);
  });

  it('SignedUploadSchema requires https, a hex signature and ttl 3600', () => {
    expect(SignedUploadSchema.safeParse(SIGNED).success).toBe(true);
    expect(SignedUploadSchema.safeParse({ ...SIGNED, ttl: 7200 }).success).toBe(false);
    expect(SignedUploadSchema.safeParse({ ...SIGNED, uploadUrl: 'http://api.cloudinary.com/x' }).success).toBe(false);
  });

  it('client env falls back to read-only mode when Firebase values are missing', () => {
    const env = readClientEnv({ VITE_API_BASE_URL: 'https://api.example.com/' });
    expect(env.VITE_API_BASE_URL).toBe('https://api.example.com');
    expect(hasFirebase(env)).toBe(false);
    expect(() => readClientEnv({ VITE_API_BASE_URL: 'not-a-url' })).toThrow();
  });
});

describe('client upload guard (tier 1 of 2)', () => {
  it.each([
    ['image/jpeg', 1000, true],
    ['image/png', MAX_UPLOAD_BYTES, true],
    ['image/webp', 10, true],
    ['image/gif', 10, false],
    ['image/svg+xml', 10, false],
    ['image/png', MAX_UPLOAD_BYTES + 1, false],
    ['image/png', 0, false],
  ])('%s of %i bytes -> ok=%s', (type, size, ok) => {
    expect(checkUploadFile(file(size, type)).ok).toBe(ok);
  });

  it('asks for a file when none is chosen', () => {
    expect(checkUploadFile(undefined)).toEqual({ ok: false, message: 'Choose an image to upload.' });
  });
});
