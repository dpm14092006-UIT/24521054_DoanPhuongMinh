// MongoStore logic with the Mongoose model methods stubbed (no mongod is available in CI here).
// The real queries and Change Streams are exercised against Atlas; see README "What needs real keys".
import { Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MatchModel } from '../src/models/Match.js';
import { ReactionModel } from '../src/models/Reaction.js';
import { MongoStore } from '../src/store/mongoStore.js';
import type { StoreEvent } from '../src/store/types.js';

const input = {
  matchday: 9,
  homeTeam: 'Man Dan FC',
  awayTeam: 'Quy Nhon Kites',
  homeGoals: 0,
  awayGoals: 0,
  playedAt: new Date('2026-10-03T12:00:00Z'),
};

function lean(value: unknown) {
  return { lean: () => Promise.resolve(value) } as never;
}

function doc(id = new Types.ObjectId()) {
  const now = new Date();
  return { _id: id, ...input, createdAt: now, updatedAt: now };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('MongoStore (stubbed models)', () => {
  it('creates a match and emits locally when Change Streams are off', async () => {
    const d = doc();
    vi.spyOn(MatchModel, 'create').mockResolvedValue({ toObject: () => d } as never);
    const store = new MongoStore({ changeStreams: false });
    const events: StoreEvent[] = [];
    store.subscribe((e) => events.push(e));
    const res = await store.createMatch(input);
    expect(res).toMatchObject({ created: true, match: { id: d._id.toHexString(), homeTeam: 'Man Dan FC' } });
    expect(events).toEqual([{ type: 'matches', op: 'insert', id: d._id.toHexString() }]);
  });

  it('replays an existing Idempotency-Key and rejects a mismatched body', async () => {
    const d = doc();
    vi.spyOn(MatchModel, 'findOne').mockReturnValue(lean(d));
    const create = vi.spyOn(MatchModel, 'create');
    const store = new MongoStore({ changeStreams: false });
    await expect(store.createMatch(input, 'key-12345678')).resolves.toMatchObject({ created: false });
    await expect(store.createMatch({ ...input, homeGoals: 4 }, 'key-12345678')).rejects.toMatchObject({ status: 409 });
    expect(create).not.toHaveBeenCalled();
  });

  it('maps an E11000 duplicate key to 409 and resolves a concurrent key race', async () => {
    const dup = Object.assign(new Error('E11000'), { code: 11000 });
    vi.spyOn(MatchModel, 'create').mockRejectedValue(dup);
    const winner = doc();
    vi.spyOn(MatchModel, 'findOne').mockReturnValueOnce(lean(null)).mockReturnValueOnce(lean(winner));
    const store = new MongoStore({ changeStreams: false });
    await expect(store.createMatch(input, 'key-12345678')).resolves.toMatchObject({ created: false, match: { id: winner._id.toHexString() } });
    await expect(store.createMatch(input)).rejects.toMatchObject({ status: 409 });
  });

  it('treats non-ObjectId ids as not found without querying', async () => {
    const findById = vi.spyOn(MatchModel, 'findById');
    const store = new MongoStore({ changeStreams: false });
    expect(await store.getMatch('nope')).toBeNull();
    expect(await store.updateMatch('nope', { homeGoals: 1 })).toBeNull();
    expect(await store.deleteMatch('nope')).toBe(false);
    expect(await store.listReactions({ matchId: 'nope', limit: 5 })).toEqual([]);
    expect(findById).not.toHaveBeenCalled();
  });

  it('deletes a match with its stories', async () => {
    const id = new Types.ObjectId().toHexString();
    vi.spyOn(MatchModel, 'deleteOne').mockResolvedValue({ deletedCount: 1 } as never);
    const cascade = vi.spyOn(ReactionModel, 'deleteMany').mockResolvedValue({ deletedCount: 2 } as never);
    const store = new MongoStore({ changeStreams: false });
    expect(await store.deleteMatch(id)).toBe(true);
    expect(cascade).toHaveBeenCalledWith({ matchId: id });
  });

  it('maps a duplicate story to 409', async () => {
    vi.spyOn(ReactionModel, 'create').mockRejectedValue(Object.assign(new Error('E11000'), { code: 11000 }));
    const store = new MongoStore({ changeStreams: false });
    await expect(
      store.createReaction({ matchId: new Types.ObjectId().toHexString(), mood: 'proud', text: 'x', authorUid: 'u', authorName: 'Fan' }),
    ).rejects.toMatchObject({ status: 409 });
  });
});
