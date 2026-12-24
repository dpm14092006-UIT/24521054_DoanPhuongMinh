import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { bearer, buildTestApp, ownedUrl } from './helpers.js';

describe('Firebase bearer guard (zero-trust token validation)', () => {
  const { app } = buildTestApp();
  const signBody = { mimeType: 'image/png', size: 1000 };

  it('rejects a sign request with no Authorization header with 401', async () => {
    const res = await request(app).post('/api/v2/media/sign').send(signBody);
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Missing bearer token');
  });

  it('rejects a forged or expired token with 401', async () => {
    const res = await request(app).post('/api/v2/media/sign').set(bearer('forged.token.value')).send(signBody);
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid or expired token');
  });

  it('rejects a non-Bearer scheme with 401', async () => {
    const res = await request(app).post('/api/v2/media/sign').set('Authorization', 'Basic dXNlcjpwYXNz').send(signBody);
    expect(res.status).toBe(401);
  });

  it.each([
    ['POST', '/api/v2/posts', { caption: 'x', mediaUrl: ownedUrl('uid-alice') }],
    ['POST', '/api/v2/posts/0123456789abcdef01234567/verify', { verified: true }],
    ['POST', '/api/v2/stories', { label: 'x', mediaUrl: ownedUrl('uid-alice', 'stories') }],
    ['POST', '/api/v2/media/upload', {}],
  ])('protects mutation %s %s with 401', async (_method, path, body) => {
    const res = await request(app).post(path).send(body);
    expect(res.status).toBe(401);
  });

  it('lets public reads through without a token but 401s an invalid one', async () => {
    expect((await request(app).get('/api/v2/posts')).status).toBe(200);
    expect((await request(app).get('/api/v2/posts').set(bearer('bad'))).status).toBe(401);
  });

  it('accepts a valid token', async () => {
    const res = await request(app).post('/api/v2/media/sign').set(bearer('token-alice')).send(signBody);
    expect(res.status).toBe(200);
  });
});
