import Pusher from 'pusher';

// Pusher phía server: chỉ server mới giữ SECRET, trình duyệt chỉ có KEY công khai
export const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID,
  key: process.env.PUSHER_KEY,
  secret: process.env.PUSHER_SECRET,
  cluster: process.env.PUSHER_CLUSTER,
  useTLS: !process.env.PUSHER_HOST,
  // Tuỳ chọn: chạy thử cục bộ với server tương thích Pusher (vd. Soketi). Bỏ trống khi deploy.
  ...(process.env.PUSHER_HOST && { host: process.env.PUSHER_HOST, port: process.env.PUSHER_PORT }),
});
