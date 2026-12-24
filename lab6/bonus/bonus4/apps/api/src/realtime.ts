import Pusher from 'pusher';
import { Post } from './models/Post';

let client: Pusher | undefined;

// Gửi đúng MỘT bài mới tới mọi trình duyệt đang mở.
export async function broadcastInserted(post: unknown) {
  const { PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER } = process.env;
  if (!PUSHER_APP_ID || !PUSHER_KEY || !PUSHER_SECRET || !PUSHER_CLUSTER) return;
  client ??= new Pusher({ appId: PUSHER_APP_ID, key: PUSHER_KEY, secret: PUSHER_SECRET, cluster: PUSHER_CLUSTER, useTLS: true });
  try {
    await client.trigger('posts', 'inserted', post);
  } catch (err) {
    console.error('[pusher]', err); // bài đã lưu rồi, realtime lỗi thì chỉ ghi log
  }
}

export function watchPosts(resumeAfter?: unknown) {
  let token = resumeAfter;
  const stream = Post.watch([{ $match: { operationType: 'insert' } }], token ? { resumeAfter: token } : {});
  stream.on('change', (event) => {
    token = event._id;
    if (event.operationType === 'insert') void broadcastInserted(event.fullDocument);
  });
  stream.on('error', (err: Error & { code?: number }) => {
    console.error('[change-stream] mất kết nối, thử lại sau 5 giây:', err.message);
    if (err.code === 286) token = undefined;
    void stream.close().catch(() => {});
    setTimeout(() => watchPosts(token), 5000);
  });
}
