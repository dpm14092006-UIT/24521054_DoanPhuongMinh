import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { STORY_LIFETIME_MS } from '../routes/stories.js';
import { bearer, buildTestApp, ownedUrl } from './helpers.js';

describe('stories API', () => {
  it('creates a 24-hour story and publishes it on the stories channel', async () => {
    const { app, realtime } = buildTestApp();
    const res = await request(app).post('/api/v2/stories').set(bearer('token-alice')).send({ label: 'Gate 3', mediaUrl: ownedUrl('uid-alice', 'stories') });
    expect(res.status).toBe(201);
    expect(Date.parse(res.body.expiresAt) - Date.parse(res.body.createdAt)).toBe(STORY_LIFETIME_MS);
    expect(realtime.publish).toHaveBeenCalledWith('hw1-stories', 'inserted', expect.objectContaining({ label: 'Gate 3' }));
  });

  it('requires a story-purpose upload', async () => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/v2/stories').set(bearer('token-alice')).send({ label: 'x', mediaUrl: ownedUrl('uid-alice', 'posts') });
    expect(res.status).toBe(400);
  });

  it('hides stories after they expire even before the TTL monitor deletes them', async () => {
    const { app, advance } = buildTestApp();
    await request(app).post('/api/v2/stories').set(bearer('token-alice')).send({ label: 'old', mediaUrl: ownedUrl('uid-alice', 'stories') });
    expect((await request(app).get('/api/v2/stories')).body).toHaveLength(1);
    advance(STORY_LIFETIME_MS + 1);
    expect((await request(app).get('/api/v2/stories')).body).toHaveLength(0);
  });
});
