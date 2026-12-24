import { env } from '../env';

export type Unsubscribe = () => void;

/**
 * Đăng ký nhận sự kiện realtime (MongoDB Change Streams → Pusher).
 * Không có VITE_PUSHER_KEY (chế độ thử) thì trả về null và giao diện tự tải lại sau thao tác.
 */
export async function subscribe(channel: string, handlers: Record<string, (data: unknown) => void>): Promise<Unsubscribe | null> {
  if (!env.VITE_PUSHER_KEY) return null;
  const { default: Pusher } = await import('pusher-js');
  const client = new Pusher(env.VITE_PUSHER_KEY, { cluster: env.VITE_PUSHER_CLUSTER, forceTLS: true });
  const ch = client.subscribe(channel);
  for (const [event, onData] of Object.entries(handlers)) ch.bind(event, onData);
  return () => {
    ch.unbind_all();
    client.unsubscribe(channel);
    client.disconnect();
  };
}
