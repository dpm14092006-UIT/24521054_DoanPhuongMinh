import { describe, expect, it, vi } from 'vitest';
import type { MatchResult } from '../src/domain/types.js';
import { TrackerService } from '../src/realtime/trackerService.js';
import { MemoryStore } from '../src/store/memoryStore.js';

describe('TrackerService', () => {
  it('rebuilds a summary if a match changes while the store is being read', async () => {
    const store = new MemoryStore();
    const gate = { resolve: (_matches: MatchResult[]) => {} };
    vi.spyOn(store, 'listMatches').mockImplementationOnce(
      () => new Promise<MatchResult[]>((resolve) => { gate.resolve = resolve; }),
    );
    const tracker = new TrackerService(store, { team: 'Man Dan FC' });
    const pending = tracker.getSummary();
    await store.createMatch({
      matchday: 1,
      homeTeam: 'Man Dan FC',
      awayTeam: 'Rival FC',
      homeGoals: 0,
      awayGoals: 1,
      playedAt: new Date('2026-08-08T12:00:00Z'),
    });
    gate.resolve([]);
    expect((await pending).losingStreak).toBe(1);
    expect((await tracker.getSummary()).losingStreak).toBe(1);
    await store.close();
  });
});
