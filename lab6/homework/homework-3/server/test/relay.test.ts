import { describe, expect, it, vi } from 'vitest';
import { REACTION_EVENT, REACTIONS_CHANNEL, SUMMARY_EVENT, TRACKER_CHANNEL, type Publisher } from '../src/realtime/publisher.js';
import { startRelay } from '../src/realtime/relay.js';
import { TrackerService } from '../src/realtime/trackerService.js';
import { MemoryStore } from '../src/store/memoryStore.js';
import { RecordingPublisher } from './testApp.js';

const base = { homeTeam: 'Man Dan FC', awayTeam: 'Rival FC', homeGoals: 0, awayGoals: 1 };
const at = (md: number) => new Date(Date.UTC(2026, 8, md));

describe('realtime relay', () => {
  it('debounces a burst of result changes into one summary push', async () => {
    const store = new MemoryStore();
    const publisher = new RecordingPublisher();
    const tracker = new TrackerService(store, { team: 'Man Dan FC' });
    const relay = startRelay({ store, tracker, publisher, debounceMs: 20 });
    for (let md = 1; md <= 3; md++) await store.createMatch({ ...base, matchday: md, playedAt: at(md) });
    await relay.flush();
    const summaries = publisher.sent.filter((s) => s.event === SUMMARY_EVENT);
    expect(summaries).toHaveLength(1);
    expect(summaries[0]).toMatchObject({ channel: TRACKER_CHANNEL, data: { losingStreak: 3 } });
    relay.stop();
  });

  it('pushes each reaction story once, without the author uid', async () => {
    const store = new MemoryStore();
    const publisher = new RecordingPublisher();
    const relay = startRelay({ store, tracker: new TrackerService(store, { team: 'Man Dan FC' }), publisher });
    const { match } = await store.createMatch({ ...base, matchday: 1, playedAt: at(1) });
    const reaction = await store.createReaction({ matchId: match.id, mood: 'furious', text: 'No!', authorUid: 'u', authorName: 'Fan' });
    // Simulate the same insert arriving twice (local emit + change stream).
    (store as unknown as { emit: (e: unknown) => void }).emit({ type: 'reaction', reaction });
    await relay.flush();
    const pushed = publisher.sent.filter((s) => s.channel === REACTIONS_CHANNEL);
    expect(pushed).toHaveLength(1);
    expect(pushed[0]?.event).toBe(REACTION_EVENT);
    expect(pushed[0]?.data).not.toHaveProperty('authorUid');
    relay.stop();
  });

  it('reports publish failures without crashing and keeps going', async () => {
    const store = new MemoryStore();
    const failing: Publisher = { enabled: true, publish: vi.fn().mockRejectedValue(new Error('pusher down')) };
    const onError = vi.fn();
    const relay = startRelay({ store, tracker: new TrackerService(store, { team: 'Man Dan FC' }), publisher: failing, debounceMs: 1, onError });
    await store.createMatch({ ...base, matchday: 1, playedAt: at(1) });
    await relay.flush();
    expect(onError).toHaveBeenCalledOnce();
    relay.stop();
  });

  it('stop() cancels a pending push', async () => {
    const store = new MemoryStore();
    const publisher = new RecordingPublisher();
    const relay = startRelay({ store, tracker: new TrackerService(store, { team: 'Man Dan FC' }), publisher, debounceMs: 50 });
    await store.createMatch({ ...base, matchday: 1, playedAt: at(1) });
    relay.stop();
    await new Promise((r) => setTimeout(r, 80));
    expect(publisher.sent).toEqual([]);
  });
});

describe('TrackerService', () => {
  it('caches until a result changes and always increases the version', async () => {
    const store = new MemoryStore();
    const fixed = new Date('2026-12-19T00:00:00Z');
    const tracker = new TrackerService(store, { team: 'Man Dan FC', now: () => fixed });
    const a = await tracker.getSummary();
    expect(await tracker.getSummary()).toBe(a);
    await store.createMatch({ ...base, matchday: 1, playedAt: at(1) });
    const b = await tracker.getSummary();
    expect(b).not.toBe(a);
    expect(b.version).toBeGreaterThan(a.version);
    expect(b.losingStreak).toBe(1);
  });
});
