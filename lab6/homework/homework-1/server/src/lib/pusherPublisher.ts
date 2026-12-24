import Pusher from 'pusher';
import type { RealtimePublisher } from '../ports.js';

export function createPusherPublisher(config: { appId: string; key: string; secret: string; cluster: string }): RealtimePublisher {
  const pusher = new Pusher({ ...config, useTLS: true });
  return {
    async publish(channel, event, payload) {
      await pusher.trigger(channel, event, payload);
    },
  };
}
