import { createHash, randomUUID } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import type { Broadcaster } from '../src/lib/realtime';
import { stubVerifier } from '../src/middleware/auth';
import { PetitionModel, PostModel } from '../src/models';
import { startChangeStreams } from '../src/realtime/changeStreams';
import { seedSampleData } from '../src/seed';

const SECRET = 'test-secret-not-real';
const app = createApp({
  verify: stubVerifier,
  cloudinary: { cloudName: 'demo-test', apiKey: 'key-test', apiSecret: SECRET },
  corsOrigins: ['http://localhost:5173'],
});
const auth = (uid = 'user-1', name = 'Minh') => ({ Authorization: `Bearer stub:${uid}:${name}` });
const img = (name = 'a.jpg') => `https://res.cloudinary.com/demo-test/image/upload/v1/s3t-pulse/${name}`;

let repl: MongoMemoryReplSet;
const events: { channel: string; event: string; data: unknown }[] = [];
const fake: Broadcaster = { trigger: async (channel, event, data) => { events.push({ channel, event, data }); } };
let stop: () => Promise<void>;

beforeAll(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(repl.getUri('s3t-test'));
  await Promise.all(mongoose.modelNames().map((n) => mongoose.model(n).syncIndexes()));
  await seedSampleData();
  stop = startChangeStreams(fake);
});
afterAll(async () => {
  await stop();
  await mongoose.disconnect();
  await repl.stop();
});
beforeEach(() => {
  events.length = 0;
});

describe('Bearer guard trả 401', () => {
  const routes = [
    ['/api/v2/media/sign', { mimeType: 'image/png', size: 100 }],
    ['/api/v2/posts', {}],
    ['/api/v2/petitions/kien-nghi-mau/sign', {}],
    ['/api/v2/streak/Man%20Dan%20FC/reactions', {}],
  ] as const;
  for (const [path, body] of routes) {
    it(`${path}: thiếu header`, async () => {
      const res = await request(app).post(path).send(body);
      expect(res.status).toBe(401);
      expect(res.headers['www-authenticate']).toContain('Bearer');
    });
  }
  it('header sai định dạng (Basic)', async () =>
    expect((await request(app).post('/api/v2/posts').set('Authorization', 'Basic abc').send({})).status).toBe(401));
  it('token hỏng', async () =>
    expect((await request(app).post('/api/v2/posts').set('Authorization', 'Bearer not-a-valid-token').send({})).status).toBe(401));
});

it('token thử mang tên tiếng Việt đã mã hoá được nhận và giải mã đúng', async () => {
  const res = await request(app)
    .post('/api/v2/posts')
    .set('Authorization', `Bearer stub:sv-uit-01:${encodeURIComponent('Sinh viên thử')}`)
    .send({ caption: 'Tên có dấu', mediaUrl: img('dau.jpg'), track: 'B', clientRequestId: randomUUID() });
  expect(res.status).toBe(201);
  expect(res.body.username).toBe('Sinh viên thử');
});

describe('Ký upload Cloudinary (không đi qua RAM server)', () => {
  it('trả chữ ký đúng thuật toán Cloudinary và KHÔNG lộ secret', async () => {
    const res = await request(app).post('/api/v2/media/sign').set(auth()).send({ mimeType: 'image/jpeg', size: 200_000 });
    expect(res.status).toBe(200);
    const { signature, timestamp, folder, allowedFormats, ttl } = res.body;
    const expected = createHash('sha1').update(`allowed_formats=${allowedFormats}&folder=${folder}&timestamp=${timestamp}${SECRET}`).digest('hex');
    expect(signature).toBe(expected);
    expect(folder).toBe('s3t-pulse/user-1');
    expect(ttl).toBe(3600);
    expect(JSON.stringify(res.body)).not.toContain(SECRET);
  });
  it('MIME lạ → 400', async () =>
    expect((await request(app).post('/api/v2/media/sign').set(auth()).send({ mimeType: 'text/html', size: 10 })).status).toBe(400));
  it('file > 5MB → 400', async () =>
    expect((await request(app).post('/api/v2/media/sign').set(auth()).send({ mimeType: 'image/png', size: 6_000_000 })).status).toBe(400));
  it('gửi file multipart thẳng vào API → 415', async () => {
    const res = await request(app).post('/api/v2/posts').set(auth()).attach('file', Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'x.jpg');
    expect(res.status).toBe(415);
  });
  it('gửi byte ảnh thô → 415', async () => {
    const res = await request(app).post('/api/v2/posts').set(auth()).set('Content-Type', 'image/png').send(Buffer.alloc(2048));
    expect(res.status).toBe(415);
  });
  it('multipart gửi kiểu chunked (không có Content-Length) cũng bị 415', async () => {
    const server = app.listen(0);
    const { port } = server.address() as AddressInfo;
    const status = await new Promise<number>((resolve, reject) => {
      const req = httpRequest(
        { port, method: 'POST', path: '/api/v2/posts', headers: { ...auth(), 'Content-Type': 'multipart/form-data; boundary=x', 'Transfer-Encoding': 'chunked' } },
        (res) => resolve(res.statusCode ?? 0),
      );
      req.on('error', reject);
      req.end('--x--');
    });
    server.close();
    expect(status).toBe(415);
  });
  it('JSON lớn hơn 16KB → 413', async () => {
    const res = await request(app).post('/api/v2/posts').set(auth()).send({ caption: 'x'.repeat(20_000) });
    expect(res.status).toBe(413);
  });
});

describe('Bài đăng', () => {
  it('tạo bài 201, gửi lại cùng clientRequestId trả 200 và không tạo trùng', async () => {
    const body = { caption: 'Ảnh mẫu trận đấu', mediaUrl: img(), track: 'B', clientRequestId: randomUUID() };
    const first = await request(app).post('/api/v2/posts').set(auth()).send(body);
    const again = await request(app).post('/api/v2/posts').set(auth()).send(body);
    expect(first.status).toBe(201);
    expect(again.status).toBe(200);
    expect(again.body._id).toBe(first.body._id);
    expect(await PostModel.countDocuments({ clientRequestId: body.clientRequestId })).toBe(1);
  });
  it('ảnh không thuộc cloud của app → 400', async () => {
    const body = { caption: 'Link lạ', mediaUrl: 'https://res.cloudinary.com/other-cloud/image/upload/a.jpg', track: 'A', clientRequestId: randomUUID() };
    expect((await request(app).post('/api/v2/posts').set(auth()).send(body)).status).toBe(400);
  });
  it('caption rỗng → 400 kèm chi tiết Zod', async () => {
    const res = await request(app).post('/api/v2/posts').set(auth()).send({ caption: '', mediaUrl: img(), track: 'A', clientRequestId: randomUUID() });
    expect(res.status).toBe(400);
    expect(res.body.details[0].path).toBe('caption');
  });
  it('GET trả danh sách mới nhất trước', async () => {
    const res = await request(app).get('/api/v2/posts');
    expect(res.status).toBe(200);
    const times = res.body.map((p: { createdAt: string }) => Date.parse(p.createdAt));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
  });
});

describe('Sửa và xoá bài (CRUD, chỉ tác giả)', () => {
  const create = async () =>
    (await request(app).post('/api/v2/posts').set(auth('chu-bai')).send({ caption: 'Trước khi sửa', mediaUrl: img('crud.jpg'), track: 'A', clientRequestId: randomUUID() })).body as { _id: string };

  it('thiếu token → 401', async () => {
    const { _id } = await create();
    expect((await request(app).patch(`/api/v2/posts/${_id}`).send({ caption: 'Hack' })).status).toBe(401);
    expect((await request(app).delete(`/api/v2/posts/${_id}`)).status).toBe(401);
  });
  it('người khác → 403 và dữ liệu giữ nguyên', async () => {
    const { _id } = await create();
    expect((await request(app).patch(`/api/v2/posts/${_id}`).set(auth('ke-khac')).send({ caption: 'Đổi trộm' })).status).toBe(403);
    expect((await request(app).delete(`/api/v2/posts/${_id}`).set(auth('ke-khac'))).status).toBe(403);
    expect((await PostModel.findById(_id).lean())?.caption).toBe('Trước khi sửa');
  });
  it('tác giả sửa chú thích rồi xoá, realtime phát updated và deleted', async () => {
    const { _id } = await create();
    const edited = await request(app).patch(`/api/v2/posts/${_id}`).set(auth('chu-bai')).send({ caption: 'Sau khi sửa' });
    expect(edited.status).toBe(200);
    expect(edited.body.caption).toBe('Sau khi sửa');
    expect((await request(app).delete(`/api/v2/posts/${_id}`).set(auth('chu-bai'))).status).toBe(204);
    expect(await PostModel.findById(_id)).toBeNull();
    for (let i = 0; i < 50 && !events.some((e) => e.event === 'deleted'); i++) await new Promise((r) => setTimeout(r, 100));
    expect(events.find((e) => e.event === 'deleted')?.data).toEqual({ _id });
    expect(events.some((e) => e.event === 'updated' && e.channel === 'posts')).toBe(true);
  });
  it('không cho sửa mediaUrl hay tác giả → 400', async () => {
    const { _id } = await create();
    expect((await request(app).patch(`/api/v2/posts/${_id}`).set(auth('chu-bai')).send({ caption: 'Ok nhé', authorUid: 'x' })).status).toBe(400);
  });
  it('bài không tồn tại → 404', async () =>
    expect((await request(app).delete('/api/v2/posts/65f0000000000000000000ff').set(auth())).status).toBe(404));
});

describe('Kiến nghị: $inc nguyên tử', () => {
  it('50 người ký cùng lúc → đếm đúng 50', async () => {
    const before = (await PetitionModel.findById('kien-nghi-mau').lean())?.count ?? 0;
    const results = await Promise.all(
      Array.from({ length: 50 }, (_, i) => request(app).post('/api/v2/petitions/kien-nghi-mau/sign').set(auth(`ky-${i}`, 'Ban'))),
    );
    expect(results.every((r) => r.status === 201)).toBe(true);
    expect((await PetitionModel.findById('kien-nghi-mau').lean())?.count).toBe(before + 50);
  });
  it('một người ký 2 lần chỉ tính 1', async () => {
    const a = await request(app).post('/api/v2/petitions/kien-nghi-mau/sign').set(auth('ky-lai'));
    const b = await request(app).post('/api/v2/petitions/kien-nghi-mau/sign').set(auth('ky-lai'));
    expect(a.status).toBe(201);
    expect(b.status).toBe(200);
    expect(b.body.alreadySigned).toBe(true);
    expect(b.body.count).toBe(a.body.count);
  });
  it('kiến nghị không tồn tại → 404', async () =>
    expect((await request(app).post('/api/v2/petitions/khong-co/sign').set(auth())).status).toBe(404));
});

describe('Change Stream → Pusher', () => {
  const waitFor = async (pred: () => boolean) => {
    for (let i = 0; i < 50 && !pred(); i++) await new Promise((r) => setTimeout(r, 100));
  };
  it('mỗi bài mới phát đúng 1 sự kiện posts/inserted đã qua Zod', async () => {
    const body = { caption: 'Bài realtime', mediaUrl: img('rt.jpg'), track: 'B', clientRequestId: randomUUID() };
    const res = await request(app).post('/api/v2/posts').set(auth()).send(body);
    await waitFor(() => events.some((e) => e.event === 'inserted'));
    const inserted = events.filter((e) => e.channel === 'posts' && e.event === 'inserted');
    expect(inserted).toHaveLength(1);
    expect(inserted[0]?.data).toMatchObject({ _id: res.body._id, caption: 'Bài realtime' });
  });
  it('ký kiến nghị phát petitions/updated kèm số mới', async () => {
    const res = await request(app).post('/api/v2/petitions/kien-nghi-mau/sign').set(auth('realtime-1'));
    await waitFor(() => events.some((e) => e.channel === 'petitions'));
    expect(events.find((e) => e.channel === 'petitions')?.data).toEqual({ _id: 'kien-nghi-mau', count: res.body.count });
  });
  it('bình luận của fan phát mandan/reaction', async () => {
    await request(app).post('/api/v2/streak/Man%20Dan%20FC/reactions').set(auth()).send({ text: 'Cố lên!', clientRequestId: randomUUID() });
    await waitFor(() => events.some((e) => e.channel === 'mandan'));
    expect(events.find((e) => e.channel === 'mandan')?.data).toMatchObject({ text: 'Cố lên!', author: 'Minh' });
  });
});

describe('Bảo mật HTTP và cấu hình', () => {
  it('có CSP, nosniff, HSTS và không có x-powered-by', async () => {
    const res = await request(app).get('/api/v2/health');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toContain('preload');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
  it('Origin lạ không được CORS cho phép', async () => {
    const res = await request(app).get('/api/v2/health').set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
  it('dữ liệu Man Dan FC là dữ liệu mẫu và qua Zod', async () => {
    const res = await request(app).get('/api/v2/streak/Man%20Dan%20FC');
    expect(res.status).toBe(200);
    expect(res.body.isSample).toBe(true);
  });
  it('Firebase chỉ cần projectId; service account phải đủ cả hai hoặc không có', () => {
    const base = { MONGODB_URI: 'mongodb://x', CLOUDINARY_CLOUD_NAME: 'a', CLOUDINARY_API_KEY: 'b', CLOUDINARY_API_SECRET: 'c', FIREBASE_PROJECT_ID: 'demo' };
    expect(loadEnv(base).AUTH_MODE).toBe('firebase');
    expect(() => loadEnv({ ...base, FIREBASE_CLIENT_EMAIL: 'a@b.c' })).toThrow(/đi cùng nhau/);
  });
  it('không cho bật đăng nhập giả ở production', () => {
    expect(() => loadEnv({ NODE_ENV: 'production', AUTH_MODE: 'stub', MONGODB_URI: 'mongodb://x', CLOUDINARY_CLOUD_NAME: 'a', CLOUDINARY_API_KEY: 'b', CLOUDINARY_API_SECRET: 'c' })).toThrow(/stub/);
  });
});
