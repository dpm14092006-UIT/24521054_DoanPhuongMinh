import express, { type ErrorRequestHandler } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { mediaRouter } from './routes/media';
import { moderationRouter } from './routes/moderation';
import { postsRouter } from './routes/posts';
import { aiRouter } from './routes/ai';
import { corsAllowlist, securityHeaders } from './security/httpHeaders';

export const app = express();
app.disable('x-powered-by');
app.use(securityHeaders());
app.use(corsAllowlist());
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});
app.use('/api/v2/media', mediaRouter);
app.use('/api/v2/posts', postsRouter);
app.use('/api/v2/moderation', moderationRouter);
app.use('/api/v2/ai', aiRouter);

// Express 5 tự đẩy lỗi của hàm async về đây, không cần try/catch ở từng route.
const onError: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof ZodError) {
    res.status(400).json({ error: 'Dữ liệu không hợp lệ', issues: err.issues });
    return;
  }
  const status = err instanceof multer.MulterError ? 400 : Number(err?.status ?? 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Lỗi máy chủ' : String(err.message) });
};
app.use(onError);
