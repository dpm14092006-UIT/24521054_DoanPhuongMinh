import request from 'supertest';
vi.mock('../src/security/verifyUploadedImage', () => ({ verifyUploadedImage: vi.fn().mockResolvedValue({ mime: 'image/png', ext: 'png' }) }));
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('firebase-admin/app', () => ({ initializeApp: vi.fn(), getApps: () => [{}] }));
vi.mock('firebase-admin/auth', () => ({
  getAuth: () => ({
    verifyIdToken: async (t: string) => {
      if (t !== 'good') throw new Error('bad token');
      return { uid: 'u1', name: 'Minh' };
    },
  }),
}));

import { app } from '../src/app';
import { Post } from '../src/models/Post';

const good = { Authorization: 'Bearer good' };
const newPost = {
  caption: 'Ảnh minh chứng',
  mediaUrl: 'https://res.cloudinary.com/demo/image/upload/v1/evidence-feed/u1/a.png',
  clientRequestId: '3f0e8a52-6a0e-4c43-9a55-0d3f5a1b2c3d',
};

beforeAll(() => {
  process.env.CLOUDINARY_CLOUD_NAME = 'demo';
  process.env.CLOUDINARY_API_KEY = 'key';
  process.env.CLOUDINARY_API_SECRET = 'test-only';
});
afterEach(() => vi.restoreAllMocks());

describe('POST /api/v2/media/sign', () => {
  const url = '/api/v2/media/sign';
  it('401 khi thiếu token', async () => {
    expect((await request(app).post(url).send({ mimeType: 'image/png', size: 10 })).status).toBe(401);
  });
  it('401 khi token sai', async () => {
    expect((await request(app).post(url).set('Authorization', 'Bearer x').send({})).status).toBe(401);
  });
  it('400 khi file quá 5MB', async () => {
    const res = await request(app).post(url).set(good).send({ mimeType: 'image/png', size: 5 * 1024 * 1024 + 1 });
    expect(res.status).toBe(400);
  });
  it('400 khi sai định dạng', async () => {
    expect((await request(app).post(url).set(good).send({ mimeType: 'application/pdf', size: 10 })).status).toBe(400);
  });
  it('200 trả chữ ký và không lộ API secret', async () => {
    const res = await request(app).post(url).set(good).send({ mimeType: 'image/png', size: 10 });
    expect(res.status).toBe(200);
    expect(res.body.fields.signature).toMatch(/^[a-f0-9]{40}/);
    expect(res.text).not.toContain('test-only');
  });
});

describe('POST /api/v2/posts', () => {
  const url = '/api/v2/posts';
  it('401 khi chưa đăng nhập', async () => {
    expect((await request(app).post(url).send(newPost)).status).toBe(401);
  });
  it('400 khi ảnh không thuộc người đăng', async () => {
    const res = await request(app).post(url).set(good).send({ ...newPost, mediaUrl: 'https://evil.example/a.png' });
    expect(res.status).toBe(400);
  });
  it('gửi trùng clientRequestId thì trả lại bài cũ, không tạo bài mới', async () => {
    vi.spyOn(Post, 'findOne').mockReturnValue({ lean: async () => ({ _id: 'old' }) } as never);
    const create = vi.spyOn(Post, 'create');
    const res = await request(app).post(url).set(good).send(newPost);
    expect(res.status).toBe(200);
    expect(res.body._id).toBe('old');
    expect(create).not.toHaveBeenCalled();
  });
  it('hai yêu cầu tới cùng lúc: unique index chặn, vẫn trả bài cũ', async () => {
    const lean = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ _id: 'first' });
    vi.spyOn(Post, 'findOne').mockReturnValue({ lean } as never);
    vi.spyOn(Post, 'create').mockRejectedValue(Object.assign(new Error('dup'), { code: 11000 }));
    const res = await request(app).post(url).set(good).send(newPost);
    expect(res.status).toBe(200);
    expect(res.body._id).toBe('first');
  });
  it('500 gọn gàng khi database lỗi', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(Post, 'findOne').mockReturnValue({ lean: async () => { throw new Error('db down'); } } as never);
    const res = await request(app).post(url).set(good).send(newPost);
    expect(res.status).toBe(500);
    expect(res.text).not.toContain('db down');
  });
});

it('avatar: chặn file giả đuôi ảnh nhờ magic bytes', async () => {
  const res = await request(app).post('/api/v2/media/avatar').set(good)
    .attach('avatar', Buffer.from('MZ fake exe'), { filename: 'a.png', contentType: 'image/png' });
  expect(res.status).toBe(400);
});

it('schema có index createdAt giảm dần và timestamps', () => {
  expect(Post.schema.indexes().some(([k]) => k.createdAt === -1)).toBe(true);
  expect(Post.schema.get('timestamps')).toBe(true);
});
