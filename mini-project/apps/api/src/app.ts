import express, { type Express } from 'express';
import type { TokenVerifier } from './middleware/auth';
import { errorHandler, notFound } from './middleware/errors';
import { corsAllowlist, jsonOnly, securityHeaders } from './middleware/security';
import { contentRouter } from './routes/content';
import { type CloudinaryConfig, mediaRouter } from './routes/media';
import { petitionsRouter } from './routes/petitions';
import { postsRouter } from './routes/posts';

export interface AppDeps {
  verify: TokenVerifier;
  cloudinary: CloudinaryConfig;
  corsOrigins: string[];
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(securityHeaders());
  app.use(corsAllowlist(deps.corsOrigins));
  app.use(jsonOnly);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/v2/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/api/v2/media', mediaRouter(deps.verify, deps.cloudinary));
  app.use('/api/v2/posts', postsRouter(deps.verify, deps.cloudinary.cloudName));
  app.use('/api/v2/petitions', petitionsRouter(deps.verify));
  app.use('/api/v2', contentRouter(deps.verify));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
