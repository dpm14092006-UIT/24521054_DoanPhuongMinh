import { setTimeout } from 'node:timers/promises';
import type { RequestHandler } from 'express';
import { createClient } from 'redis';

const WINDOW = 60;

function connect() {
  const client = createClient({ url: process.env.REDIS_URL, disableOfflineQueue: true });
  client.on('error', (err: Error) => console.error('[redis]', err.message));
  return client.connect();
}
let connection: ReturnType<typeof connect> | undefined;

// connect() chờ mãi khi Redis không tới được, nên chỉ đợi tối đa 1 giây rồi cho yêu cầu đi tiếp.
const redis = () =>
  process.env.REDIS_URL ? Promise.race([(connection ??= connect()), setTimeout(1000, null, { ref: false })]) : null;

const SLIDING_WINDOW = `
local now = redis.call('INCR', KEYS[1])
if now == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1] * 2) end
local before = tonumber(redis.call('GET', KEYS[2]) or '0')
return math.ceil(before * ARGV[2]) + now`;

export const rateLimit = (name: string, max: number): RequestHandler => async (req, res, next) => {
  let used = 0;
  try {
    const seconds = Date.now() / 1000;
    const slot = Math.floor(seconds / WINDOW);
    const previousWeight = 1 - (seconds % WINDOW) / WINDOW;
    const key = (s: number) => `rl:{${name}:${req.user!.uid}}:${s}`;
    const store = await redis();
    used = Number(await store?.eval(SLIDING_WINDOW, {
      keys: [key(slot), key(slot - 1)],
      arguments: [String(WINDOW), String(previousWeight)],
    }) ?? 0);
  } catch (err) {
    console.error('[rate-limit] Redis lỗi, tạm bỏ qua giới hạn', err);
  }
  if (used > max) {
    res.set('Retry-After', String(WINDOW)).status(429).json({ error: 'Bạn thao tác quá nhanh, thử lại sau 1 phút' });
    return;
  }
  next();
};
