import { describe, expect, it } from 'vitest';
import type { MatchInput } from '../src/domain/schemas.js';
import { MemoryStore } from '../src/store/memoryStore.js';
import type { StoreEvent } from '../src/store/types.js';

const input: MatchInput = {
  matchday: 9,
  homeTeam: 'Man Dan FC',
  awayTeam: 'Quy Nhon Kites',
  homeGoals: 0,
  awayGoals: 0,
  playedAt: new Date('2026-10-03T12:00:00Z'),
};

describe('MemoryStore', () => {
  it('creates a match and emits an insert event', async () => {
    const store = new MemoryStore();
    const events: StoreEvent[] = [];
    store.subscribe((e) => events.push(e));
    const { match, created } = await store.createMatch(input);
    expect(created).toBe(true);
    expect(events).toEqual([{ type: 'matches', op: 'insert', id: match.id }]);
  });

  it('replays an Idempotency-Key without creating a second match', async () => {
    const store = new MemoryStore();
    const first = await store.createMatch(input, 'key-12345678');
    const again = await store.createMatch({ ...input }, 'key-12345678');
    expect(again).toEqual({ match: first.match, created: false });
    expect(await store.listMatches()).toHaveLength(1);
  });

  it('rejects a reused key with a different body and a duplicate fixture', async () => {
    const store = new MemoryStore();
    await store.createMatch(input, 'key-12345678');
    await expect(store.createMatch({ ...input, homeGoals: 3 }, 'key-12345678')).rejects.toMatchObject({ status: 409 });
    await expect(store.createMatch(input)).rejects.toMatchObject({ status: 409 });
  });

  it('updates and deletes, cascading reaction stories', async () => {
    const store = new MemoryStore();
    const { match } = await store.createMatch(input, 'key-12345678');
    const updated = await store.updateMatch(match.id, { homeGoals: 1, awayGoals: undefined });
    expect(updated).toMatchObject({ homeGoals: 1, awayGoals: 0 });
    await store.createReaction({ matchId: match.id, mood: 'hopeful', text: 'Finally a point', authorUid: 'u1', authorName: 'Fan' });
    expect(await store.deleteMatch(match.id)).toBe(true);
    expect(await store.deleteMatch(match.id)).toBe(false);
    expect(await store.listReactions({ limit: 10 })).toEqual([]);
    expect(await store.updateMatch(match.id, { homeGoals: 2 })).toBeNull();
    // The key is free again after the delete.
    expect((await store.createMatch(input, 'key-12345678')).created).toBe(true);
  });

  it('keeps one story per fan per match and hides expired stories', async () => {
    let now = new Date('2026-10-03T13:00:00Z');
    const store = new MemoryStore({ reactionTtlMs: 3600_000, now: () => now });
    const { match } = await store.createMatch(input);
    const story = { matchId: match.id, mood: 'proud' as const, text: 'Clean sheet!', authorUid: 'u1', authorName: 'Fan' };
    await store.createReaction(story);
    await expect(store.createReaction(story)).rejects.toMatchObject({ status: 409 });
    now = new Date(now.getTime() + 10 * 60_000);
    await store.createReaction({ ...story, authorUid: 'u2', text: 'Second' });
    const list = await store.listReactions({ matchId: match.id, limit: 10 });
    expect(list.map((r) => r.text)).toEqual(['Second', 'Clean sheet!']);
    now = new Date(now.getTime() + 55 * 60_000); // first story is now 65 min old
    expect((await store.listReactions({ limit: 10 })).map((r) => r.text)).toEqual(['Second']);
  });

  it('stops notifying after unsubscribe and close', async () => {
    const store = new MemoryStore();
    const events: StoreEvent[] = [];
    const off = store.subscribe((e) => events.push(e));
    off();
    await store.createMatch(input);
    await store.close();
    expect(events).toEqual([]);
  });
});
