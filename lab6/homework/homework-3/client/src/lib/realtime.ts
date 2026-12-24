// Pusher subscription for live summaries and reaction stories. Every payload is parsed with Zod
// before it touches state. Without a Pusher key the hooks fall back to polling.
import { reactionSchema, trackerSummarySchema, type Reaction, type TrackerSummary } from './schemas';

export const TRACKER_CHANNEL = 'hw3-tracker';
export const REACTIONS_CHANNEL = 'hw3-reactions';
export const SUMMARY_EVENT = 'summary.updated';
export const REACTION_EVENT = 'reaction.created';

export interface RealtimeHandlers {
  onSummary?: (s: TrackerSummary) => void;
  onReaction?: (r: Reaction) => void;
  onStatus?: (connected: boolean) => void;
}

export interface RealtimeConfig {
  key: string | undefined;
  cluster: string;
}

/** Returns an unsubscribe function. Resolves to a no-op when realtime is off. */
export async function subscribeRealtime(config: RealtimeConfig, handlers: RealtimeHandlers): Promise<() => void> {
  if (!config.key) return () => undefined;
  const { default: Pusher } = await import('pusher-js');
  const pusher = new Pusher(config.key, { cluster: config.cluster });
  pusher.connection.bind('state_change', (states: { current: string }) => {
    handlers.onStatus?.(states.current === 'connected');
  });
  const tracker = pusher.subscribe(TRACKER_CHANNEL);
  tracker.bind(SUMMARY_EVENT, (data: unknown) => {
    const parsed = trackerSummarySchema.safeParse(data);
    if (parsed.success) handlers.onSummary?.(parsed.data);
  });
  const reactions = pusher.subscribe(REACTIONS_CHANNEL);
  reactions.bind(REACTION_EVENT, (data: unknown) => {
    const parsed = reactionSchema.safeParse(data);
    if (parsed.success) handlers.onReaction?.(parsed.data);
  });
  return () => {
    tracker.unbind_all();
    reactions.unbind_all();
    pusher.unsubscribe(TRACKER_CHANNEL);
    pusher.unsubscribe(REACTIONS_CHANNEL);
    pusher.disconnect();
  };
}
