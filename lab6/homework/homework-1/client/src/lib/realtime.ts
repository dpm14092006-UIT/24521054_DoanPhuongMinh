import Pusher from 'pusher-js';

// Minimal surface of pusher-js that the hooks use, so tests can pass a fake.
export interface ChannelLike {
  bind(event: string, handler: (data: unknown) => void): void;
  unbind_all(): void;
}
export interface RealtimeClient {
  subscribe(channel: string): ChannelLike;
  unsubscribe(channel: string): void;
  disconnect(): void;
}
export type RealtimeFactory = () => RealtimeClient;

// Only the public key and cluster reach the browser; the Pusher secret stays on the server.
export function createPusherFactory(key: string, cluster: string): RealtimeFactory {
  return () => new Pusher(key, { cluster }) as unknown as RealtimeClient;
}
