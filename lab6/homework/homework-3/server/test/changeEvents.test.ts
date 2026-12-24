import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { matchChangeToEvent, reactionChangeToEvent } from '../src/store/changeEvents.js';

describe('change stream mapping', () => {
  const id = new Types.ObjectId();

  it('maps match insert/update/delete/replace and ignores other operations', () => {
    for (const op of ['insert', 'update', 'delete', 'replace']) {
      expect(matchChangeToEvent({ operationType: op, documentKey: { _id: id } })).toEqual({ type: 'matches', op, id: id.toHexString() });
    }
    expect(matchChangeToEvent({ operationType: 'invalidate' })).toBeNull();
    expect(matchChangeToEvent({ operationType: 'drop' })).toBeNull();
  });

  it('maps a reaction insert with its full document', () => {
    const matchId = new Types.ObjectId();
    const createdAt = new Date('2026-10-03T13:00:00Z');
    const e = reactionChangeToEvent({
      operationType: 'insert',
      documentKey: { _id: id },
      fullDocument: { _id: id, matchId, authorUid: 'u1', authorName: 'Fan', mood: 'hopeful', text: 'hi', createdAt, expiresAt: '2026-10-05T13:00:00Z' },
    });
    expect(e).toEqual({
      type: 'reaction',
      reaction: {
        id: id.toHexString(),
        matchId: matchId.toHexString(),
        authorUid: 'u1',
        authorName: 'Fan',
        mood: 'hopeful',
        text: 'hi',
        createdAt,
        expiresAt: new Date('2026-10-05T13:00:00Z'),
      },
    });
  });

  it('ignores reaction deletes (TTL expiry) and inserts without a document', () => {
    expect(reactionChangeToEvent({ operationType: 'delete', documentKey: { _id: id } })).toBeNull();
    expect(reactionChangeToEvent({ operationType: 'insert', fullDocument: null })).toBeNull();
  });
});
