// Realtime port. Pusher in production; a no-op when Pusher is not configured
// (the client then falls back to polling).
import Pusher from 'pusher';

export const TRACKER_CHANNEL = 'hw3-tracker';
export const REACTIONS_CHANNEL = 'hw3-reactions';
export const SUMMARY_EVENT = 'summary.updated';
export const REACTION_EVENT = 'reaction.created';

export interface Publisher {
  readonly enabled: boolean;
  publish(channel: string, event: string, data: unknown): Promise<void>;
}

export const noopPublisher: Publisher = {
  enabled: false,
  publish: () => Promise.resolve(),
};

export interface PusherConfig {
  appId: string;
  key: string;
  secret: string;
  cluster: string;
}

export function createPusherPublisher(config: PusherConfig): Publisher {
  const pusher = new Pusher({ ...config, useTLS: true });
  return {
    enabled: true,
    async publish(channel, event, data) {
      await pusher.trigger(channel, event, data);
    },
  };
}
