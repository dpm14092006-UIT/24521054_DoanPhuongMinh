import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
vi.mock('firebase-admin/app', () => ({ getApps: () => [{}], initializeApp: vi.fn() }));
vi.mock('firebase-admin/auth', () => ({ getAuth: () => ({ verifyIdToken: async () => ({ uid: 'u1', name: 'Local test' }) }) }));
import { app } from '../src/app';
import { Post } from '../src/models/Post';

const body = { caption: 'Byte verification through the actual posts route', mediaUrl: 'https://res.cloudinary.com/demo/image/upload/evidence-feed/u1/proof.png', clientRequestId: '10000000-0000-4000-8000-000000000001' };
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const send = (data = body) => request(app).post('/api/v2/posts').set('Authorization', 'Bearer local-test-identity').send(data);

beforeEach(() => {
  process.env.CLOUDINARY_CLOUD_NAME = 'demo';
  vi.spyOn(Post, 'findOne').mockReturnValue({ lean: async () => null } as never);
  vi.spyOn(Post, 'create').mockResolvedValue({ toJSON: () => ({ ...body, _id: 'saved', authorUid: 'u1' }) } as never);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('actual POST route accepts PNG bytes and stores once', async () => {
  const fetch = vi.fn(async () => new Response(png, { status: 206 }));
  vi.stubGlobal('fetch', fetch);
  expect((await send()).status).toBe(201);
  expect(Post.create).toHaveBeenCalledOnce();
  expect(fetch).toHaveBeenCalledOnce();
});
it('actual POST route rejects executable bytes despite image/png declaration', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal('fetch', async () => new Response('MZ executable', { status: 206, headers: { 'content-type': 'image/png' } }));
  expect((await send()).status).toBe(415);
  expect(Post.create).not.toHaveBeenCalled();
});
it('actual POST route rejects foreign media URL before fetching', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  expect((await send({ ...body, mediaUrl: 'https://evil.example/proof.png' })).status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
  expect(Post.create).not.toHaveBeenCalled();
});
it('idempotent retry returns existing post without fetching expired Cloudinary media', async () => {
  vi.spyOn(Post, 'findOne').mockReturnValue({ lean: async () => ({ ...body, _id: 'already-saved' }) } as never);
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const response = await send();
  expect(response.status).toBe(200);
  expect(response.body._id).toBe('already-saved');
  expect(fetch).not.toHaveBeenCalled();
  expect(Post.create).not.toHaveBeenCalled();
});
it('AI stream requires authentication and validates the draft before streaming', async () => {
  expect((await request(app).post('/api/v2/ai/caption').send({ draft: 'test' })).status).toBe(401);
  expect((await request(app).post('/api/v2/ai/caption').set('Authorization', 'Bearer local-test-identity').send({ draft: 'x' })).status).toBe(400);
});
