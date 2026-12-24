import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
vi.mock('firebase-admin/app', () => ({ initializeApp: vi.fn(), getApps: () => [{}] }));
vi.mock('firebase-admin/auth', () => ({ getAuth: () => ({ verifyIdToken: async (value: string) => {
  if (value !== token) throw new Error('Invalid local test identity');
  return { uid, name: 'Local test identity' };
} }) }));
import { app } from '../src/app';
import { Post } from '../src/models/Post';

const uid = `bonus4-${randomUUID()}`;
// Identity provider and Cloudinary fetch are controlled fixtures; Express and MongoDB are real.
const token = `local-${uid}`;
const mediaUrl = `https://res.cloudinary.com/local-integration/image/upload/evidence-feed/${uid}/proof.png`;
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const send = (id: string, url = mediaUrl) => request(app).post('/api/v2/posts').set('Authorization', `Bearer ${token}`).send({ caption: 'Bonus 4 local magic-byte proof', mediaUrl: url, clientRequestId: id });

beforeAll(async () => {
  vi.stubEnv('CLOUDINARY_CLOUD_NAME', 'local-integration');
  await mongoose.connect('mongodb://127.0.0.1:57017/lab6_bonus4_test?replicaSet=lab6&directConnection=true');
  await Post.init();
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => { await mongoose.disconnect(); vi.unstubAllEnvs(); });

it('real Express + MongoDB 8 persists a valid PNG and returns the saved post on retry', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(png, { headers: { 'Content-Type': 'image/png' } }));
  const id = randomUUID();
  const created = await send(id);
  expect(created.status).toBe(201);
  expect(await Post.countDocuments({ authorUid: uid, clientRequestId: id })).toBe(1);
  fetch.mockRejectedValue(new Error('controlled Cloudinary outage'));
  const repeated = await send(id);
  expect(repeated.status).toBe(200);
  expect(repeated.body._id).toBe(created.body._id);
  expect(fetch).toHaveBeenCalledTimes(1);
  console.log(JSON.stringify({ uid, clientRequestId: id, created: created.status, retry: repeated.status, savedId: created.body._id, documents: 1 }));
});

it('real Express + MongoDB 8 rejects executable bytes renamed PNG with 415 and writes nothing', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(new Uint8Array([0x4d, 0x5a, ...new Array<number>(20).fill(0)]), { headers: { 'Content-Type': 'image/png' } }));
  const id = randomUUID();
  const rejected = await send(id);
  expect(rejected.status).toBe(415);
  expect(await Post.countDocuments({ authorUid: uid, clientRequestId: id })).toBe(0);
  console.log(JSON.stringify({ clientRequestId: id, status: rejected.status, error: rejected.body.error, documents: 0 }));
});

it('unapproved image host is rejected before fetching or writing', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch');
  const id = randomUUID();
  const rejected = await send(id, 'https://example.invalid/proof.png');
  expect(rejected.status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
  expect(await Post.countDocuments({ clientRequestId: id })).toBe(0);
});
