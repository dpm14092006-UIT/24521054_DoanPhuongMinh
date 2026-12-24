import mongoose from 'mongoose';
import { app } from './app';
import { watchPosts } from './realtime';

const required = ['MONGODB_URI', 'FIREBASE_PROJECT_ID', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error('Thiếu biến trong apps/api/.env:', missing.join(', '));
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI!);
watchPosts();
const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`API chạy ở http://localhost:${port}`));
