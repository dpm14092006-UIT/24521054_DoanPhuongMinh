import { describe, expect, it } from 'vitest';
import { parseEnv } from '../config/env.js';
import { createCloudinaryStorage } from '../lib/cloudinaryStorage.js';
import { matchesDeclaredType, sniffImageType } from '../lib/magicBytes.js';
import { CLOUD, JPEG_BYTES, PNG_BYTES, WEBP_BYTES, ownedUrl } from './helpers.js';

describe('magic bytes', () => {
  it('recognises jpeg, png and webp and nothing else', () => {
    expect(sniffImageType(JPEG_BYTES)).toBe('image/jpeg');
    expect(sniffImageType(PNG_BYTES)).toBe('image/png');
    expect(sniffImageType(WEBP_BYTES)).toBe('image/webp');
    expect(sniffImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
    expect(sniffImageType(Buffer.alloc(0))).toBeNull();
    expect(matchesDeclaredType(JPEG_BYTES, 'image/png')).toBe(false);
  });
});

describe('Cloudinary ownership check', () => {
  const storage = createCloudinaryStorage(CLOUD);
  it('accepts only this user’s folder for this purpose', () => {
    expect(storage.isOwnedUrl(ownedUrl('uid-alice'), 'uid-alice', 'post')).toBe(true);
    expect(storage.isOwnedUrl(ownedUrl('uid-alice').replace('/v1734600000', ''), 'uid-alice', 'post')).toBe(true);
    expect(storage.isOwnedUrl(ownedUrl('uid-alice'), 'uid-bob', 'post')).toBe(false);
    expect(storage.isOwnedUrl(ownedUrl('uid-alice'), 'uid-alice', 'story')).toBe(false);
    expect(storage.isOwnedUrl(ownedUrl('uid-alice').replace(CLOUD.cloudName, 'other-cloud'), 'uid-alice', 'post')).toBe(false);
    expect(storage.isOwnedUrl(`${ownedUrl('uid-alice')}?x=1`, 'uid-alice', 'post')).toBe(false);
  });
});

describe('env validation', () => {
  const base = {
    MONGODB_URI: 'mongodb+srv://u:p@c.example.net/lab06_hw1',
    GOOGLE_APPLICATION_CREDENTIALS: 'package.json', // any existing file
    CLIENT_ORIGIN: 'http://localhost:5173/, https://app.example.com',
    PUSHER_APP_ID: '1',
    PUSHER_KEY: 'k',
    PUSHER_SECRET: 's',
    PUSHER_CLUSTER: 'ap1',
    CLOUDINARY_CLOUD_NAME: 'demo',
    CLOUDINARY_API_KEY: '123',
    CLOUDINARY_API_SECRET: 'super-secret-value',
  };

  it('parses and normalises a valid config', () => {
    const parsed = parseEnv(base);
    expect(parsed.ok && parsed.env.CLIENT_ORIGIN).toEqual(['http://localhost:5173', 'https://app.example.com']);
    expect(parsed.ok && parsed.env.PORT).toBe(5001);
  });

  it('reports variable names but never secret values', () => {
    const parsed = parseEnv({ ...base, MONGODB_URI: 'postgres://nope', CLOUDINARY_API_SECRET: 'short' });
    expect(parsed.ok).toBe(false);
    const text = parsed.ok ? '' : parsed.problems.join('\n');
    expect(text).toContain('MONGODB_URI');
    expect(text).toContain('CLOUDINARY_API_SECRET');
    expect(text).not.toContain('short');
    expect(text).not.toContain('postgres://nope');
  });
});
