// Store change → Pusher. Match changes are debounced so a burst (seed, bulk fix)
// publishes one fresh summary; reaction stories are pushed one by one, deduplicated by id.
import { toPublicReaction } from '../domain/reaction.js';
import type { Store } from '../store/types.js';
import {
  REACTION_EVENT,
  REACTIONS_CHANNEL,
  SUMMARY_EVENT,
  TRACKER_CHANNEL,
  type Publisher,
} from './publisher.js';
import type { TrackerService } from './trackerService.js';

export interface RelayOptions {
  store: Store;
  tracker: TrackerService;
  publisher: Publisher;
  debounceMs?: number;
  onError?: (err: unknown) => void;
}

export interface Relay {
  stop(): void;
  /** Resolves once pending debounced work has been published (used by tests and shutdown). */
  flush(): Promise<void>;
}

export function startRelay(options: RelayOptions): Relay {
  const { store, tracker, publisher, debounceMs = 150 } = options;
  const onError = options.onError ?? ((err: unknown) => {
    console.error('[relay] publish failed', err);
  });
  const seenReactions = new Set<string>();
  let timer: NodeJS.Timeout | null = null;
  let inflight: Promise<void> = Promise.resolve();

  const publishSummary = async () => {
    try {
      const summary = await tracker.getSummary();
      await publisher.publish(TRACKER_CHANNEL, SUMMARY_EVENT, summary);
    } catch (err) {
      onError(err);
    }
  };

  const unsubscribe = store.subscribe((event) => {
    if (event.type === 'matches') {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        inflight = inflight.then(publishSummary);
      }, debounceMs);
      return;
    }
    const { reaction } = event;
    if (seenReactions.has(reaction.id)) return;
    seenReactions.add(reaction.id);
    if (seenReactions.size > 1000) {
      const oldest = seenReactions.values().next().value;
      if (oldest !== undefined) seenReactions.delete(oldest);
    }
    inflight = inflight.then(async () => {
      try {
        await publisher.publish(REACTIONS_CHANNEL, REACTION_EVENT, toPublicReaction(reaction));
      } catch (err) {
        onError(err);
      }
    });
  });

  return {
    stop() {
      unsubscribe();
      if (timer) clearTimeout(timer);
      timer = null;
    },
    async flush() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
        inflight = inflight.then(publishSummary);
      }
      await inflight;
    },
  };
}
