import type { RealtimePublisher } from '../ports.js';

// A Pusher outage must not fail a write that is already stored: log the message and move on.
export async function publishSafely(realtime: RealtimePublisher, channel: string, event: string, payload: unknown): Promise<void> {
  try {
    await realtime.publish(channel, event, payload);
  } catch (err) {
    console.error(`[realtime] publish ${channel}/${event} failed:`, err instanceof Error ? err.message : 'unknown');
  }
}
