// Bonus 4: POST /api/v2/ai/caption trả chữ dạng stream (text/plain, từng mẩu).
import { Router } from 'express';
import { once } from 'node:events';
import { z } from 'zod';
import { aiMode, captionStream } from '../lib/aiCaption';
import { verifyFirebaseToken } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';

export const aiRouter = Router();

const Body = z.object({ draft: z.string().trim().min(3).max(300) });

aiRouter.post('/caption', verifyFirebaseToken, rateLimit('ai', 5), async (req, res) => {
  const { draft } = Body.parse(req.body);
  const stop = new AbortController();
  res.on('close', () => stop.abort()); // người dùng bấm Dừng hoặc đóng tab thì ngừng gọi Gemini

  res.set({
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-AI-Mode': aiMode(),
  });
  res.flushHeaders();
  try {
    for await (const piece of captionStream(draft, stop.signal)) {
      if (stop.signal.aborted) break;
      if (!res.write(piece)) await once(res, 'drain', { signal: stop.signal });
    }
  } catch (err) {
    if (!stop.signal.aborted) {
      console.error('[ai] lỗi khi stream', err);
      res.write('\n[Lỗi: không tạo được gợi ý, hãy thử lại]');
    }
  }
  res.end();
});
