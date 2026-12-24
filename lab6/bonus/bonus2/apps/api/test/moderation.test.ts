import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('firebase-admin/app', () => ({ initializeApp: vi.fn(), getApps: () => [{}] }));
vi.mock('firebase-admin/auth', () => ({ getAuth: () => ({ verifyIdToken: async () => ({ uid: 'u1', name: 'Minh' }) }) }));

const fakeDb = {
  userRole: { findFirst: vi.fn() },
  moderationLog: { findMany: vi.fn() },
  $executeRaw: vi.fn(),
};
vi.mock('../src/db', () => ({ db: () => fakeDb }));

import { app } from '../src/app';
import { Post } from '../src/models/Post';

const auth = { Authorization: 'Bearer good' };
const id = '0123456789abcdef01234567';
const url = `/api/v2/moderation/${id}`;
const body = { action: 'verify', reason: 'Đã đối chiếu nguồn' };

beforeEach(() => {
  fakeDb.userRole.findFirst.mockResolvedValue({ userId: 'u1' });
  vi.spyOn(Post, 'exists').mockResolvedValue({ _id: id } as never);
  vi.spyOn(Post, 'updateOne').mockResolvedValue({} as never);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('POST /api/v2/moderation/:postId', () => {
  it('401 khi chưa đăng nhập', async () => {
    expect((await request(app).post(url).send(body)).status).toBe(401);
  });
  it('403 khi không phải moderator, không ghi gì', async () => {
    fakeDb.userRole.findFirst.mockResolvedValue(null);
    expect((await request(app).post(url).set(auth).send(body)).status).toBe(403);
    expect(fakeDb.$executeRaw).not.toHaveBeenCalled();
  });
  it('201: ghi nhật ký bằng tham số rồi mới sửa bài', async () => {
    const res = await request(app).post(url).set(auth).send(body);
    expect(res.status).toBe(201);
    expect(fakeDb.$executeRaw.mock.calls[0]?.slice(1)).toEqual([id, 'u1', 'verify', body.reason]);
    expect(fakeDb.$executeRaw.mock.invocationCallOrder[0]!).toBeLessThan(vi.mocked(Post.updateOne).mock.invocationCallOrder[0]!);
  });
  it('404 khi không có bài, 400 khi id sai', async () => {
    vi.spyOn(Post, 'exists').mockResolvedValue(null as never);
    expect((await request(app).post(url).set(auth).send(body)).status).toBe(404);
    expect((await request(app).post('/api/v2/moderation/abc').set(auth).send(body)).status).toBe(400);
  });
  it('ghi nhật ký lỗi thì bài không đổi', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fakeDb.$executeRaw.mockRejectedValueOnce(new Error('db'));
    expect((await request(app).post(url).set(auth).send(body)).status).toBe(500);
    expect(Post.updateOne).not.toHaveBeenCalled();
  });
});
