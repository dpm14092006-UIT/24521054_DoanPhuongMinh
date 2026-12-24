// Express 5 app factory. Every dependency is injected, so tests run the real routes
// against an in-memory store, a fake token verifier and a recording publisher.
import cors from 'cors';
import express, { type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import type { TokenVerifier } from './auth/verifier.js';
import { currentUser, requireAdmin, requireAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import type { Publisher } from './realtime/publisher.js';
import type { TrackerService } from './realtime/trackerService.js';
import { matchesRouter } from './routes/matches.js';
import { reactionsRouter } from './routes/reactions.js';
import type { Store } from './store/types.js';

export interface AppDeps {
  store: Store;
  tracker: TrackerService;
  verifier: TokenVerifier;
  publisher: Publisher;
  adminUids: readonly string[];
  corsOrigins: readonly string[];
  writeRateLimitPerMin?: number;
}

export function createApp(deps: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render/Vercel sit behind one proxy hop
  app.use(helmet());
  app.use(
    cors({
      origin: [...deps.corsOrigins],
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      // sentry-trace and baggage let Sentry link browser traces to API spans.
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'sentry-trace', 'baggage'],
      exposedHeaders: ['Idempotent-Replayed'],
      maxAge: 600,
    }),
  );
  app.use(express.json({ limit: '16kb' }));

  const auth = requireAuth(deps.verifier, deps.adminUids);
  const writeLimit: RequestHandler = rateLimit({
    windowMs: 60_000,
    limit: deps.writeRateLimitPerMin ?? 60,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'rate_limited', message: 'Too many write requests, try again in a minute' } },
  });

  app.get('/healthz', (_req, res) => {
    res.json({ ok: true, realtime: deps.publisher.enabled ? 'pusher' : 'polling', auth: deps.verifier.mode });
  });

  app.get('/api/v1/tracker', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(await deps.tracker.getSummary());
  });

  app.get('/api/v1/me', auth, (_req, res) => {
    res.json({ user: currentUser(res) });
  });

  app.use('/api/v1/matches', matchesRouter(deps.store, { auth, admin: requireAdmin, writeLimit }));
  app.use('/api/v1/reactions', reactionsRouter(deps.store, { auth, writeLimit }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
