// Dịch vụ thật (Firebase, Cloudinary, Pusher lấy từ .env) nhưng MongoDB trong bộ nhớ, khỏi cần Atlas/Docker.
// Dữ liệu mất khi tắt. Chạy: npm run dev:memory (ở thư mục mini-project).
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const repl = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
process.env.MONGODB_URI = repl.getUri('s3t-pulse');
await import('./server');
process.on('exit', () => void repl.stop());
