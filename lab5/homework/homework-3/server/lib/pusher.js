import Pusher from 'pusher';

// Pusher phía server: chỉ server mới giữ SECRET, trình duyệt chỉ có KEY công khai
export const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID,
  key: process.env.PUSHER_KEY,
  secret: process.env.PUSHER_SECRET,
  cluster: process.env.PUSHER_CLUSTER,
  useTLS: true,
});
