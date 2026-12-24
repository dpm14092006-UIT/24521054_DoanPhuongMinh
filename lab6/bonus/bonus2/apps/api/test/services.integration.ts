import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Only the identity provider and outbound Pusher delivery are simulated.
// Prisma, SQL, MongoDB, Change Streams, Redis and Express routes run for real.
vi.mock('firebase-admin/app', () => ({ initializeApp: vi.fn(), getApps: () => [{}] }));
vi.mock('firebase-admin/auth', () => ({ getAuth: () => ({ verifyIdToken: async (uid: string) => ({ uid, name: 'Integration' }) }) }));
const { trigger } = vi.hoisted(() => ({ trigger: vi.fn().mockResolvedValue(undefined) }));
vi.mock('pusher', () => ({ default: class { trigger = trigger; } }));

import { app } from '../src/app';
import { db } from '../src/db';
import { Post } from '../src/models/Post';
import { watchPosts } from '../src/realtime';

const run = randomUUID();
const moderator = `moderator-${run}`;
const member = `member-${run}`;
const clientRequestId = randomUUID();
const mediaUrl = `https://res.cloudinary.com/local-integration/image/upload/evidence-feed/${moderator}/proof.png`;
let postId: string;

describe('real PostgreSQL 17 + MongoDB 8 + Redis 7', () => {
  beforeAll(async () => {
    for (const key of ['DATABASE_URL', 'MONGODB_URI', 'REDIS_URL']) {
      if (!process.env[key]) throw new Error(`Missing ${key}; see README local integration instructions`);
    }
    process.env.CLOUDINARY_CLOUD_NAME = 'local-integration';
    await mongoose.connect(process.env.MONGODB_URI!, { monitorCommands: true });
    await Post.init();
    await db().user.create({ data: { id: member, displayName: 'Integration member' } });
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await db().$disconnect();
  });

  it('applies the migration and grants a moderator through the actual CLI', async () => {
    const output = execFileSync(process.execPath, ['--import', 'tsx', 'src/grantRole.ts', moderator, 'Integration moderator', 'moderator'], {
      cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8', env: process.env,
    });
    expect(output).toContain('moderator');
    expect(await db().userRole.findFirst({ where: { userId: moderator, role: { name: 'moderator' } } })).not.toBeNull();
    await expect(db().userRole.create({ data: { userId: `missing-${run}`, roleId: -1 } })).rejects.toThrow();
  });

  it('concurrent POST requests store exactly one MongoDB document', async () => {
    const send = () => request(app).post('/api/v2/posts').set('Authorization', `Bearer ${moderator}`).send({ caption: `Real database proof ${run}`, mediaUrl, clientRequestId });
    const responses = await Promise.all([send(), send(), send(), send()]);
    expect(responses.map(r => r.status).sort()).toEqual([200, 200, 200, 201]);
    postId = responses[0]!.body._id as string;
    expect(await Post.countDocuments({ authorUid: moderator, clientRequestId })).toBe(1);
  });

  it('returns 401/403/201 using actual relational role checks and writes the log', async () => {
    const endpoint = `/api/v2/moderation/${postId}`;
    const body = { action: 'verify', reason: `Verified locally ${run}` };
    expect((await request(app).post(endpoint).send(body)).status).toBe(401);
    expect((await request(app).post(endpoint).set('Authorization', `Bearer ${member}`).send(body)).status).toBe(403);
    expect((await request(app).post(endpoint).set('Authorization', `Bearer ${moderator}`).send(body)).status).toBe(201);
    expect((await Post.findById(postId))?.moderation).toBe('verify');
    const logs = await db().moderationLog.findMany({ where: { targetId: postId } });
    expect(logs).toHaveLength(1);
    expect(logs[0]?.actorId).toBe(moderator);
  });

  it('PostgreSQL rejects UPDATE, DELETE and TRUNCATE of the append-only ledger', async () => {
    await expect(db().$executeRaw`UPDATE moderation_logs SET reason = 'tampered' WHERE target_id = ${postId}`).rejects.toThrow('chỉ cho phép thêm mới');
    await expect(db().$executeRaw`DELETE FROM moderation_logs WHERE target_id = ${postId}`).rejects.toThrow('chỉ cho phép thêm mới');
    await expect(db().$executeRaw`TRUNCATE moderation_logs`).rejects.toThrow('chỉ cho phép thêm mới');
    expect(await db().moderationLog.count({ where: { targetId: postId } })).toBe(1);
  });

  it('the production Change Stream broadcasts a direct MongoDB insert once', async () => {
    const realWatch = Post.watch.bind(Post);
    const ready = new Promise<void>(resolve => {
      mongoose.connection.getClient().once('commandSucceeded', event => {
        if (event.commandName === 'aggregate') resolve();
      });
    });
    const stream = realWatch([{ $match: { operationType: 'insert' } }]);
    const spy = vi.spyOn(Post, 'watch').mockReturnValue(stream);
    Object.assign(process.env, { PUSHER_APP_ID: 'integration', PUSHER_KEY: 'integration', PUSHER_SECRET: 'integration', PUSHER_CLUSTER: 'ap1' });
    watchPosts();
    try {
      await ready;
      const direct = await Post.create({ authorUid: moderator, username: 'Direct MongoDB insert', caption: `Change stream ${run}`, mediaUrl, clientRequestId: randomUUID() });
      await vi.waitFor(() => expect(trigger).toHaveBeenCalledTimes(1), { timeout: 10000 });
      expect(trigger.mock.calls[0]?.[0]).toBe('posts');
      expect(String(trigger.mock.calls[0]?.[2]._id)).toBe(String(direct._id));
      await Post.updateOne({ _id: direct._id }, { moderation: 'reject' });
      const feed = await request(app).get('/api/v2/posts');
      expect(feed.body.some((p: { _id: string }) => p._id === String(direct._id))).toBe(false);
    } finally {
      spy.mockRestore();
      await stream.close();
      for (const key of ['PUSHER_APP_ID', 'PUSHER_KEY', 'PUSHER_SECRET', 'PUSHER_CLUSTER']) delete process.env[key];
    }
  });

  it('the actual media signing route returns 429 after 10 requests against Redis', async () => {
    process.env.CLOUDINARY_API_KEY = 'local-integration';
    process.env.CLOUDINARY_API_SECRET = randomUUID();
    const sign = () => request(app).post('/api/v2/media/sign').set('Authorization', `Bearer ${moderator}`).send({ mimeType: 'image/png', size: 1024 });
    const results = [];
    for (let i = 0; i < 11; i++) results.push(await sign());
    expect(results.slice(0, 10).every(r => r.status === 200)).toBe(true);
    expect(results[10]?.status).toBe(429);
    expect(results[10]?.headers['retry-after']).toBe('60');
  });
});
