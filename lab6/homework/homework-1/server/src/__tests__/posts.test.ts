import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { bearer, buildTestApp, ownedUrl } from './helpers.js';

async function createPost(app: Parameters<typeof request>[0], token = 'token-alice', caption = 'Evidence #1') {
  const uid = token === 'token-alice' ? 'uid-alice' : 'uid-bob';
  return request(app).post('/api/v2/posts').set(bearer(token)).send({ caption, mediaUrl: ownedUrl(uid) });
}

describe('posts API', () => {
  it('creates a post from the verified token, not from the body, and publishes one delta event', async () => {
    const { app, realtime } = buildTestApp();
    const res = await request(app)
      .post('/api/v2/posts')
      .set(bearer('token-alice'))
      .send({ caption: '  Photo of the scene  ', mediaUrl: ownedUrl('uid-alice'), authorUid: 'uid-bob', username: 'mallory' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ authorUid: 'uid-alice', username: 'alice', caption: 'Photo of the scene', verifyCount: 0, verifiedByMe: false });
    expect(res.body._id).toMatch(/^[0-9a-f]{24}$/);
    expect(realtime.publish).toHaveBeenCalledTimes(1);
    expect(realtime.publish).toHaveBeenCalledWith('hw1-posts', 'inserted', expect.objectContaining({ _id: res.body._id }));
  });

  it('refuses a mediaUrl that is not this user’s signed upload', async () => {
    const { app } = buildTestApp();
    for (const mediaUrl of [ownedUrl('uid-bob'), ownedUrl('uid-alice', 'stories'), 'https://evil.example.com/a.jpg', ownedUrl('uid-alice', 'posts', 'gif')]) {
      const res = await request(app).post('/api/v2/posts').set(bearer('token-alice')).send({ caption: 'x', mediaUrl });
      expect(res.status, mediaUrl).toBe(400);
    }
  });

  it('rejects an http (non-https) URL and an empty caption via Zod', async () => {
    const { app } = buildTestApp();
    const a = await request(app).post('/api/v2/posts').set(bearer('token-alice')).send({ caption: 'x', mediaUrl: 'http://res.cloudinary.com/a.jpg' });
    const b = await request(app).post('/api/v2/posts').set(bearer('token-alice')).send({ caption: '   ', mediaUrl: ownedUrl('uid-alice') });
    expect(a.status).toBe(400);
    expect(b.status).toBe(400);
    expect(b.body.issues[0].path).toBe('caption');
  });

  it('still returns 201 when the realtime publish fails', async () => {
    const failing = { publish: async () => Promise.reject(new Error('pusher down')) };
    const { app } = buildTestApp({ realtime: failing });
    const res = await createPost(app);
    expect(res.status).toBe(201);
  });

  it('lists newest first with a limit and a createdAt cursor', async () => {
    const { app } = buildTestApp();
    for (const n of [1, 2, 3]) await createPost(app, 'token-alice', `post ${n}`);
    const all = await request(app).get('/api/v2/posts');
    expect(all.body.map((p: { caption: string }) => p.caption)).toEqual(['post 3', 'post 2', 'post 1']);
    const page = await request(app).get('/api/v2/posts').query({ limit: 1, before: all.body[0].createdAt });
    expect(page.body.map((p: { caption: string }) => p.caption)).toEqual(['post 2']);
    expect((await request(app).get('/api/v2/posts').query({ limit: 500 })).status).toBe(400);
  });

  it('verify: author cannot verify own evidence (403)', async () => {
    const { app } = buildTestApp();
    const post = await createPost(app);
    const res = await request(app).post(`/api/v2/posts/${post.body._id}/verify`).set(bearer('token-alice')).send({ verified: true });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('You cannot verify your own evidence');
  });

  it('verify is idempotent per user, can be undone and broadcasts the new count', async () => {
    const { app, realtime } = buildTestApp();
    const post = await createPost(app);
    const url = `/api/v2/posts/${post.body._id}/verify`;
    const first = await request(app).post(url).set(bearer('token-bob')).send({ verified: true });
    const again = await request(app).post(url).set(bearer('token-bob')).send({ verified: true });
    expect(first.body).toMatchObject({ verifyCount: 1, verifiedByMe: true });
    expect(again.body.verifyCount).toBe(1);
    expect(realtime.publish).toHaveBeenLastCalledWith('hw1-posts', 'verified', { _id: post.body._id, verifyCount: 1 });

    const feedForBob = await request(app).get('/api/v2/posts').set(bearer('token-bob'));
    expect(feedForBob.body[0].verifiedByMe).toBe(true);
    const feedAnon = await request(app).get('/api/v2/posts');
    expect(feedAnon.body[0].verifiedByMe).toBe(false);

    const undo = await request(app).post(url).set(bearer('token-bob')).send({ verified: false });
    expect(undo.body).toMatchObject({ verifyCount: 0, verifiedByMe: false });
  });

  it('verify: 400 for a malformed id or body, 404 for an unknown post', async () => {
    const { app } = buildTestApp();
    expect((await request(app).post('/api/v2/posts/not-an-id/verify').set(bearer('token-bob')).send({ verified: true })).status).toBe(400);
    expect((await request(app).post('/api/v2/posts/0123456789abcdef01234567/verify').set(bearer('token-bob')).send({ verified: 'yes' })).status).toBe(400);
    expect((await request(app).post('/api/v2/posts/0123456789abcdef01234567/verify').set(bearer('token-bob')).send({ verified: true })).status).toBe(404);
  });

  it('answers unknown routes with JSON 404 and sends security headers', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/No route/);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('only allows the configured CORS origin', async () => {
    const { app } = buildTestApp();
    const ok = await request(app).get('/healthz').set('Origin', 'http://localhost:5173');
    const bad = await request(app).get('/healthz').set('Origin', 'https://evil.example.com');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });
});
