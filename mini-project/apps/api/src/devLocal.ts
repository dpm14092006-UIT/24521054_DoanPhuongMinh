// Chạy thử KHÔNG cần tài khoản nào: MongoDB trong RAM (replica set để có Change Stream),
// đăng nhập giả (AUTH_MODE=stub), Cloudinary giả, Pusher chỉ ghi log.
// Dùng cho chụp màn hình và Playwright. Ảnh "tải lên" ở chế độ này KHÔNG đi tới Cloudinary thật.
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const repl = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
Object.assign(process.env, {
  NODE_ENV: 'development',
  PORT: process.env.PORT ?? '8080',
  MONGODB_URI: repl.getUri('s3t-pulse'),
  AUTH_MODE: 'stub',
  CLOUDINARY_CLOUD_NAME: 'demo-stub',
  CLOUDINARY_API_KEY: 'stub-api-key',
  CLOUDINARY_API_SECRET: 'stub-secret-not-real',
});
console.warn('[dev:local] MongoDB RAM + đăng nhập giả + Cloudinary giả. Không dùng cho nộp bài thật.');
await import('./server');
process.on('exit', () => void repl.stop());
