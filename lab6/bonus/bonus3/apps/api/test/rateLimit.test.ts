import express from 'express';
import request from 'supertest';
import { expect, it, vi } from 'vitest';
import { rateLimit } from '../src/middleware/rateLimit';

it('Redis không kết nối được thì yêu cầu vẫn đi tiếp, không bị treo', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  process.env.REDIS_URL = 'redis://127.0.0.1:1';
  const app = express();
  app.post('/', (req, _res, next) => { req.user = { uid: 'u1', name: 'Minh' }; next(); }, rateLimit('t', 1), (_req, res) => { res.sendStatus(204); });
  expect((await request(app).post('/')).status).toBe(204);
  expect((await request(app).post('/')).status).toBe(204);
}, 4000);
