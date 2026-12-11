import express from 'express';
import cors from 'cors';
import mediaRouter from './routes/media.js';
import { avatarRouter } from './routes/avatar.js';
import { postsRouter } from './routes/posts.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: 'http://localhost:5173' }));
  app.use(express.json());
  app.use('/api/v2/media', mediaRouter);
  app.use('/api/v2/posts', postsRouter);
  app.use('/api/v2', avatarRouter);
  return app;
}
