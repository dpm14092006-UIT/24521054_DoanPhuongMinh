import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

vi.mock('firebase-admin/app', () => ({ initializeApp: vi.fn(), getApps: () => [{}] }));
vi.mock('firebase-admin/auth', () => ({ getAuth: () => ({ verifyIdToken: async () => ({ uid: 'local-proof', name: 'Local integration' }) }) }));
import { app } from '../src/app';
import { Post } from '../src/models/Post';

beforeAll(async () => {
  process.env.CLOUDINARY_CLOUD_NAME = 'local-integration';
  await mongoose.connect('mongodb://127.0.0.1:57017/lab6_bonus1_test?replicaSet=lab6&directConnection=true');
  await Post.init();
});
afterAll(async () => { await mongoose.disconnect(); });

it('MongoDB 8: four concurrent requests create one document; retry returns the same ID', async () => {
  const clientRequestId = randomUUID();
  const body = { caption: 'Bonus 1 real MongoDB idempotency proof', mediaUrl: 'https://res.cloudinary.com/local-integration/image/upload/evidence-feed/local-proof/proof.png', clientRequestId };
  const send = () => request(app).post('/api/v2/posts').set('Authorization', 'Bearer local-identity').send(body);
  const responses = await Promise.all([send(), send(), send(), send()]);
  expect(responses.map(r => r.status).sort()).toEqual([200, 200, 200, 201]);
  const retry = await send();
  expect(retry.status).toBe(200);
  expect(retry.body._id).toBe(responses[0]?.body._id);
  expect(await Post.countDocuments({ authorUid: 'local-proof', clientRequestId })).toBe(1);
  console.log(JSON.stringify({ clientRequestId, documentId: retry.body._id, concurrentStatuses: responses.map(r => r.status), retryStatus: retry.status, documentCount: 1 }));
});
