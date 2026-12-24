import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { errorHandler, notFound } from './middleware/errors.js';
import type { AppDeps } from './ports.js';
import { mediaRouter } from './routes/media.js';
import { postsRouter } from './routes/posts.js';
import { storiesRouter } from './routes/stories.js';

export function createApp(deps: AppDeps): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  // CORS allowlist from CLIENT_ORIGIN; requests from other origins get no CORS headers.
  app.use(cors({ origin: deps.allowedOrigins, methods: ['GET', 'POST'], allowedHeaders: ['Content-Type', 'Authorization'] }));
  app.use(express.json({ limit: '16kb' }));

  app.get('/healthz', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/api/v2/media', mediaRouter(deps));
  app.use('/api/v2/posts', postsRouter(deps));
  app.use('/api/v2/stories', storiesRouter(deps));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
