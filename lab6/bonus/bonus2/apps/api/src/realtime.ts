import Pusher from 'pusher';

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
