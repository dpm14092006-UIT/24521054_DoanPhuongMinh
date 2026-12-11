import express from 'express';
import mediaRouter from './routes/media.js';
import { avatarRouter } from './routes/avatar.js';

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/v2/media', mediaRouter);
  app.use('/api/v2', avatarRouter);
  return app;
}
