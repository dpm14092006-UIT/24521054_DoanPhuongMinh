import mongoose from 'mongoose';
import { createApp } from './app.js';
import { parseEnv } from './config/env.js';
import { createCloudinaryStorage } from './lib/cloudinaryStorage.js';
import { createFirebaseVerifier } from './lib/firebaseVerifier.js';
import { createPusherPublisher } from './lib/pusherPublisher.js';
import { mongoPosts, mongoStories } from './repositories/mongo.js';

async function main(): Promise<void> {
  const parsed = parseEnv(process.env);
  if (!parsed.ok) {
    console.error('[env] Invalid server configuration:\n  - ' + parsed.problems.join('\n  - '));
    process.exit(1);
  }
  const env = parsed.env;

  mongoose.set('strictQuery', true);
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
  // Build the indexes declared in the schemas ({ createdAt: -1 }, TTL on stories).
  await Promise.all([mongoose.model('Post').syncIndexes(), mongoose.model('Story').syncIndexes()]);
  console.log(`[mongo] connected to "${mongoose.connection.name}"`);

  const app = createApp({
    allowedOrigins: env.CLIENT_ORIGIN,
    verifyToken: createFirebaseVerifier(),
    posts: mongoPosts,
    stories: mongoStories,
    media: createCloudinaryStorage({
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      apiSecret: env.CLOUDINARY_API_SECRET,
    }),
    realtime: createPusherPublisher({
      appId: env.PUSHER_APP_ID,
      key: env.PUSHER_KEY,
      secret: env.PUSHER_SECRET,
      cluster: env.PUSHER_CLUSTER,
    }),
  });

  const server = app.listen(env.PORT, () => console.log(`[http] HW1 API on http://localhost:${env.PORT}`));
  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err: unknown) => {
  console.error('[fatal]', err instanceof Error ? err.message : 'unknown error');
  process.exit(1);
});
