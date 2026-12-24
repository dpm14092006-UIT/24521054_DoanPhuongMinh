import mongoose from 'mongoose';
import { createApp } from './app';
import { loadEnv } from './env';
import { firebaseVerifier, stubVerifier } from './middleware/auth';
import { logBroadcaster, pusherBroadcaster } from './lib/realtime';
import { startChangeStreams } from './realtime/changeStreams';
import { seedSampleData } from './seed';

const env = loadEnv();
await mongoose.connect(env.MONGODB_URI);
await seedSampleData();

const verify =
  env.AUTH_MODE === 'stub'
    ? stubVerifier
    : await firebaseVerifier({ projectId: env.FIREBASE_PROJECT_ID ?? '', clientEmail: env.FIREBASE_CLIENT_EMAIL ?? '', privateKey: env.FIREBASE_PRIVATE_KEY ?? '' });
if (env.AUTH_MODE === 'stub') console.warn('[api] ⚠️ AUTH_MODE=stub: chỉ dùng để chạy thử trên máy');

const pusher =
  env.PUSHER_APP_ID && env.PUSHER_KEY && env.PUSHER_SECRET && env.PUSHER_CLUSTER
    ? await pusherBroadcaster({ appId: env.PUSHER_APP_ID, key: env.PUSHER_KEY, secret: env.PUSHER_SECRET, cluster: env.PUSHER_CLUSTER })
    : logBroadcaster;
const stopStreams = startChangeStreams(pusher);

const app = createApp({
  verify,
  cloudinary: { cloudName: env.CLOUDINARY_CLOUD_NAME, apiKey: env.CLOUDINARY_API_KEY, apiSecret: env.CLOUDINARY_API_SECRET },
  corsOrigins: env.CORS_ORIGINS.split(',').map((s) => s.trim()),
});
const server = app.listen(env.PORT, () => console.info(`[api] http://localhost:${env.PORT}/api/v2/health`));

const shutdown = async () => {
  server.close();
  await stopStreams();
  await mongoose.disconnect();
  process.exit(0);
};
process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
