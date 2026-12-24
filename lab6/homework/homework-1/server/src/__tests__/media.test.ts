import { v2 as cloudinary } from 'cloudinary';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { MAX_UPLOAD_BYTES } from '../schemas/media.js';
import { CLOUD, JPEG_BYTES, PNG_BYTES, WEBP_BYTES, bearer, buildTestApp } from './helpers.js';

describe('POST /api/v2/media/sign', () => {
  it('issues Cloudinary signed parameters with a 1-hour TTL', async () => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/v2/media/sign').set(bearer('token-alice')).send({ mimeType: 'image/jpeg', size: 2048 });
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    const body = res.body;
    expect(body.ttl).toBe(3600);
    expect(body.uploadUrl).toBe(`https://api.cloudinary.com/v1_1/${CLOUD.cloudName}/image/upload`);
    expect(body.apiKey).toBe(CLOUD.apiKey);
    expect(body.params.timestamp).toBe(Math.floor(Date.parse('2026-12-19T09:00:00.000Z') / 1000));
    expect(new Date(body.expiresAt).getTime() / 1000).toBe(body.params.timestamp + 3600);
    expect(body.params.public_id).toMatch(/^lab6-hw1\/uid-alice\/posts\/[0-9a-f-]{36}$/);
    expect(body.params.allowed_formats).toBe('jpg,png,webp');
    // The signature must be exactly what Cloudinary computes from the same params and the secret.
    expect(body.signature).toBe(cloudinary.utils.api_sign_request(body.params, CLOUD.apiSecret));
  });

  it('never sends the API secret to the browser', async () => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/v2/media/sign').set(bearer('token-alice')).send({ mimeType: 'image/png', size: 10 });
    expect(JSON.stringify(res.body)).not.toContain(CLOUD.apiSecret);
  });

  it('uses the stories folder for purpose=story and a new public_id every time', async () => {
    const { app } = buildTestApp();
    const a = await request(app).post('/api/v2/media/sign').set(bearer('token-bob')).send({ mimeType: 'image/webp', size: 10, purpose: 'story' });
    const b = await request(app).post('/api/v2/media/sign').set(bearer('token-bob')).send({ mimeType: 'image/webp', size: 10, purpose: 'story' });
    expect(a.body.params.public_id).toMatch(/^lab6-hw1\/uid-bob\/stories\//);
    expect(a.body.params.public_id).not.toBe(b.body.params.public_id);
  });

  it.each([
    [{ mimeType: 'image/gif', size: 10 }],
    [{ mimeType: 'application/pdf', size: 10 }],
    [{ mimeType: 'image/png', size: MAX_UPLOAD_BYTES + 1 }],
    [{ mimeType: 'image/png', size: 0 }],
    [{ mimeType: 'image/png' }],
    [{ mimeType: 'image/png', size: 10, purpose: 'avatar' }],
  ])('rejects invalid body %j with 400', async (body) => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/v2/media/sign').set(bearer('token-alice')).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  it('returns 400 for malformed JSON instead of crashing', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .post('/api/v2/media/sign')
      .set(bearer('token-alice'))
      .set('Content-Type', 'application/json')
      .send('{"mimeType":');
    expect(res.status).toBe(400);
  });
});

describe('POST /api/v2/media/upload (Multer fallback)', () => {
  it.each([
    ['png', PNG_BYTES, 'image/png'],
    ['jpg', JPEG_BYTES, 'image/jpeg'],
    ['webp', WEBP_BYTES, 'image/webp'],
  ])('accepts a real %s file', async (ext, bytes, contentType) => {
    const { app, media } = buildTestApp();
    const res = await request(app)
      .post('/api/v2/media/upload')
      .set(bearer('token-alice'))
      .attach('file', bytes, { filename: `a.${ext}`, contentType });
    expect(res.status).toBe(201);
    expect(res.body.mediaUrl).toMatch(/^https:\/\/res\.cloudinary\.com\//);
    expect(media.uploadBuffer).toHaveBeenCalledOnce();
  });

  it('rejects a disallowed MIME type in fileFilter', async () => {
    const { app, media } = buildTestApp();
    const res = await request(app)
      .post('/api/v2/media/upload')
      .set(bearer('token-alice'))
      .attach('file', Buffer.from('GIF89a'), { filename: 'a.gif', contentType: 'image/gif' });
    expect(res.status).toBe(400);
    expect(media.uploadBuffer).not.toHaveBeenCalled();
  });

  it('rejects a file whose bytes do not match the declared type (magic bytes)', async () => {
    const { app, media } = buildTestApp();
    const res = await request(app)
      .post('/api/v2/media/upload')
      .set(bearer('token-alice'))
      .attach('file', Buffer.from('MZ\x90\x00 not really a png'), { filename: 'evil.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/does not match/);
    expect(media.uploadBuffer).not.toHaveBeenCalled();
  });

  it('rejects files over 5 MB with 413', async () => {
    const { app } = buildTestApp();
    const big = Buffer.concat([PNG_BYTES, Buffer.alloc(MAX_UPLOAD_BYTES)]);
    const res = await request(app).post('/api/v2/media/upload').set(bearer('token-alice')).attach('file', big, { filename: 'big.png', contentType: 'image/png' });
    expect(res.status).toBe(413);
  });

  it('requires the file field', async () => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/v2/media/upload').set(bearer('token-alice')).field('purpose', 'post');
    expect(res.status).toBe(400);
  });
});
