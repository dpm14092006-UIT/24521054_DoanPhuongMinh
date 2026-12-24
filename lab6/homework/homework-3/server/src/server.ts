// Process entry: validate env, boot adapters, listen, shut down cleanly on SIGTERM (Render).
import { bootstrap } from './bootstrap.js';
import { loadEnv } from './config/env.js';

const env = loadEnv();
const runtime = await bootstrap(env);
const { app } = runtime;

const server = app.listen(env.PORT, () => {
  console.info(
    `[hw3-api] http://localhost:${env.PORT} | store=${env.DATA_STORE} auth=${env.AUTH_MODE} | CORS: ${env.CLIENT_ORIGIN.join(', ') || '(none)'}`,
  );
});

const shutdown = (signal: string) => {
  console.info(`[hw3-api] ${signal} received, closing`);
  server.close(() => {
    void runtime.close().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', () => {
  shutdown('SIGTERM');
});
process.on('SIGINT', () => {
  shutdown('SIGINT');
});
